import {SaveComparison,SaveTool} from '@/components/GraceLibrary';
import {ToolCheck} from '@/components/ToolCheck';
import { planLabel, reviewedPlan, planCaution } from '@/lib/plan-evidence';
import { PageJsonLd } from '@/components/PageJsonLd';
import { Suspense } from 'react';
import Link from 'next/link';
import { PageIntro } from '@/components/PageIntro';
import { supabase } from '@/lib/supabase';
import { knownSlugsInOrder, orderBySlug } from '@/lib/compare-tools';
import { getPublishedToolNames } from '@/lib/catalog-tools';
import { getActiveAffiliateGoSlugs, toolHasAffiliate, visitHref } from '@/lib/affiliate-links';
import { fallbackTools } from '@/lib/fallback-data';
import { PUBLIC_TOOL_COLUMNS } from '@/lib/tool-columns';
import { ChangeSelectionLink } from './ChangeSelectionLink';
import { CompareSelector } from './CompareSelector';

export const metadata = {
  title: 'Compare AI Tools',
  description: 'Compare AI tools side-by-side to find the best fit for your needs.',
  alternates: { canonical: '/compare' },
};

async function getToolsForComparison(slugs: string[]) {
  try {
    const { data, error } = await supabase
      .from('tools')
      .select(`
        ${PUBLIC_TOOL_COLUMNS},
        tool_categories(
          is_primary,
          categories(*)
        )
      `)
      .in('slug', slugs)
      .eq('status', 'published');

    if (error) {
      console.error('Supabase error in compare:', error);
    }
    
    const filtered = (data || []).filter((tool: any) => 
      slugs.includes(tool.slug) && tool.status === 'published'
    );

    if (filtered.length > 0) {
      return orderBySlug(filtered, slugs);
    }

    return orderBySlug(
      fallbackTools.filter((tool: any) =>
        slugs.includes(tool.slug) && tool.status === 'published'
      ),
      slugs
    );
  } catch (error) {
    console.error('Exception in getToolsForComparison:', error);
    return [];
  }
}

export default async function ComparePage(props: {
  searchParams: Promise<{ tools?: string }>;
}) {
  const searchParams = await props.searchParams;
  const requestedSlugs = searchParams.tools?.split(',').filter(Boolean) || [];
  const availableTools = await getPublishedToolNames();

  const toolSlugs = knownSlugsInOrder(requestedSlugs, availableTools);
  const [records, affiliates] = await Promise.all([
    toolSlugs.length > 0 ? getToolsForComparison(toolSlugs) : Promise.resolve([]),
    getActiveAffiliateGoSlugs(),
  ]);

  const tools = records.map((tool:any) => reviewedPlan(tool));
  const hasPaidLinks = tools.some((t: any) => toolHasAffiliate(affiliates, t.slug));

  if (tools.length < 2) {
    return (
      <div className="scroll-mt-16">
        <PageJsonLd path="/compare" name="Compare AI Tools" description="Compare AI tools side by side: pricing, free tiers and features." type="WebApplication" />
        <PageIntro
          title="Compare AI tools"
          accent="scales"
          lead="Pick two or three tools and see price, category and what each one is for, side by side."
        />
        <section className="py-10 md:py-14">
          <div className="container-max max-w-4xl">
            <div id="compare-selector" tabIndex={-1}>
              <Suspense fallback={<p className="text-soft">Loading selector…</p>}>
                <CompareSelector tools={availableTools} />
              </Suspense>
            </div>

            <div className="text-center mt-8">
              <Link href="/tools" className="btn-secondary">
                Back to all tools
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="scroll-mt-16">
      <PageIntro
        above={<ChangeSelectionLink />}
        title={<>Compare {tools.map((t: any) => t.name).join(' vs ')}</>}
        accent="scales"
        lead="Prices as listed on each tool's site. A person checks them; dates are in the last row."
      />
      <section className="py-10 md:py-14">
        <div className="container-max">
          <SaveComparison slugs={tools.map(tool=>tool.slug)}/>
          {hasPaidLinks && (
            <p className="text-sm font-semibold text-orange-ink mb-4 text-center">
              Paid link: Some tools below have paid links that may earn us a commission.
            </p>
          )}
          <div role="region" aria-label="Tool comparison" tabIndex={0} className="overflow-x-auto rounded-2xl border border-line bg-card focus-ring">
            <table className="w-full border-collapse compare-table">
              <caption className="sr-only">
                Side-by-side comparison of {tools.map((t: any) => t.name).join(', ')}
              </caption>
              <thead>
                <tr className="bg-cream-2/60">
                  <th scope="col" className="text-left p-4 border-b border-line font-fraunces font-bold text-green min-w-[180px]">
                    Feature
                  </th>
                  {tools.map((tool: any) => (
                    <th key={tool.id} scope="col" className="text-left p-4 border-b border-l border-line min-w-[240px]">
                      <Link 
                        href={`/tools/${tool.slug}`}
                        className="font-fraunces font-bold text-xl text-green underline decoration-line underline-offset-4 hover:decoration-green focus-ring rounded inline-block"
                      >
                        {tool.name}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row" className="text-left p-4 border-b border-line font-semibold text-soft align-top">My Library</th>
                  {tools.map(tool=><td key={tool.slug} className="p-4 border-b border-l border-line align-top">
                    <SaveTool item={{slug:tool.slug,name:tool.name}}/>
                  </td>)}
                </tr>
                <tr>
                  <th scope="row" className="text-left p-4 border-b border-line font-semibold text-soft align-top">
                    Description
                  </th>
                  {tools.map((tool: any) => (
                    <td key={tool.id} className="p-4 border-b border-l border-line align-top">
                      {tool.description || tool.tagline || 'No description available'}
                    </td>
                  ))}
                </tr>
                
                <tr className="bg-cream-2/60">
                  <th scope="row" className="text-left p-4 border-b border-line font-semibold text-soft align-top">
                    Pricing
                  </th>
                  {tools.map((tool: any) => (
                    <td key={tool.id} className="p-4 border-b border-l border-line align-top">
                      <strong className="block">{planLabel(tool)}</strong>
                      {tool.pricing_summary || 'Price not listed'}
                      <span className="block text-sm mt-2">{planCaution(tool)}</span>
                      {tool.source_url && /^https:\/\//i.test(tool.source_url) && <a className="block underline mt-2" href={tool.source_url}>Check {tool.name} terms</a>}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="text-left p-4 border-b border-line align-top">Before you start</th>
                  {tools.map((tool:any)=><td key={tool.slug} className="p-4 border-b border-l border-line align-top">
                    <ToolCheck slug={tool.slug} expanded/>
                  </td>)}
                </tr>
                <tr>
                  <th scope="row" className="text-left p-4 border-b border-line align-top">Platforms</th>
                  {tools.map((tool:any) => <td key={tool.id} className="p-4 border-b border-l border-line align-top">
                    {tool.platforms?.join(', ') || 'Not confirmed'}
                  </td>)}
                </tr>

                <tr>
                  <th scope="row" className="text-left p-4 border-b border-line font-semibold text-soft align-top">
                    Main category
                  </th>
                  {tools.map((tool: any) => {
                    const primaryCat = (tool.tool_categories as any[])?.find(tc => tc.is_primary)?.categories;
                    return (
                      <td key={tool.id} className="p-4 border-b border-l border-line align-top">
                        {primaryCat ? (
                          <Link 
                            href={`/category/${primaryCat.slug}`}
                            className="text-green hover:underline focus-ring rounded"
                          >
                            {primaryCat.name}
                          </Link>
                        ) : 'Not categorized'}
                      </td>
                    );
                  })}
                </tr>

                <tr className="bg-cream-2/60">
                  <th scope="row" className="text-left p-4 border-b border-line font-semibold text-soft align-top">
                    Website
                  </th>
                  {tools.map((tool: any) => {
                    const paid = toolHasAffiliate(affiliates, tool.slug);
                    return (
                      <td key={tool.id} className="p-4 border-b border-l border-line align-top">
                        {paid ? (
                          <p className="text-sm font-semibold text-orange-ink mb-2">
                            Paid link: we may earn a commission if you sign up.
                          </p>
                        ) : null}
                        <a
                          href={visitHref(affiliates, tool.slug)}
                          rel={paid ? 'sponsored nofollow noopener' : 'noopener'}
                          className="text-green hover:underline focus-ring rounded"
                        >
                          Visit {tool.name}
                          {paid ? <span className="sr-only"> (paid link)</span> : null}
                        </a>
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <th scope="row" className="text-left p-4 border-b border-line font-semibold text-soft align-top">
                    Price last checked
                  </th>
                  {tools.map((tool: any) => (
                    <td key={tool.id} className="p-4 border-b border-l border-line align-top">
                      {tool.pricing_summary && tool.last_verified_at ? new Date(tool.last_verified_at).toLocaleDateString('en-US', {timeZone:'UTC',year:'numeric',month:'short',day:'numeric'}) : 'Not verified'}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          <div id="compare-selector" tabIndex={-1} className="mt-12 max-w-4xl mx-auto">
            <Suspense fallback={<p className="text-soft">Loading selector…</p>}>
              <CompareSelector tools={availableTools} />
            </Suspense>
          </div>

          <div className="mt-8 text-center">
            <Link href="/tools" className="btn-secondary">
              Back to all tools
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
