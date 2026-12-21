import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { PUBLIC_TOOL_COLUMNS } from '@/lib/tool-columns';
import { rethrowQueryFailure, toolFromQuery } from '@/lib/public-cache';
import { resolveToolPage } from '@/lib/tool-lookup';
import type { Tool, Category } from '@/types/database';
import { generateToolSchema, generateBreadcrumbSchema, safeJsonLd } from '@/lib/json-ld';
import { isToolSponsored } from '@/lib/sponsor-placements';
import { SponsoredLabel } from '@/components/SponsoredLabel';
import { ArrowLeft, Check, ExternalLink } from 'lucide-react';
import { OrangeSwoosh } from '@/components/OrangeSwoosh';
import { getPublishedCatalogTools, publishedFallbackTools } from '@/lib/catalog-tools';
import { A11yListingNotes, A11yPreviewBanner, A11yReportBlock, A11ySafetyNote } from '@/components/A11yCategory';
import { getA11yNotesForTool } from '@/lib/a11y-notes';
import { A11Y_CATEGORY_SLUG } from '@/lib/a11y-category';
import { A11Y_FIXTURE_CATEGORY, A11Y_FIXTURE_SLUG_PREFIX, getA11yFixtureTool, isA11yPreviewFixtureEnabled } from '@/lib/a11y-preview-fixture';

export const revalidate = 3600;

export async function generateStaticParams() {
  if (process.env.NEXT_PUBLIC_CATALOG_REVIEW === '1') return [];
  const tools = await getPublishedCatalogTools();
  return tools.map((tool) => ({ slug: tool.slug }));
}


async function getTool(slug: string) {
  // Shared by the page and generateMetadata. A missing row (no error) can still
  // resolve to the preview fixture or a curated fallback. A Supabase or network
  // error, including HTTP 402, throws so Next serves the error boundary (5xx)
  // and does not cache a 404.
  let data: any = null;
  let error: { message?: string; code?: string } | null = null;
  try {
    const result = await supabase
      .from('tools')
      .select(`
        ${PUBLIC_TOOL_COLUMNS},
        tool_categories(
          is_primary,
          categories(*)
        )
      `)
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();
    data = result.data;
    error = result.error;
  } catch (cause) {
    rethrowQueryFailure(cause, 'tool query failed');
  }

  const preview = slug.startsWith(A11Y_FIXTURE_SLUG_PREFIX) && isA11yPreviewFixtureEnabled()
    ? getA11yFixtureTool(slug)
    : null;

  return resolveToolPage(slug, data, error, {
    preview: preview
      ? { ...preview, tool_categories: [{ is_primary: true, categories: A11Y_FIXTURE_CATEGORY }] } as any
      : null,
    fallbacks: publishedFallbackTools(),
  });
}

async function getAffiliateLink(toolId: string) {
  let data: { go_slug?: string | null } | null = null;
  let error: { message?: string; code?: string } | null = null;
  try {
    const result = await supabase
      .from('affiliate_links')
      .select('go_slug')
      .eq('tool_id', toolId)
      .eq('is_active', true)
      .maybeSingle();
    data = result.data;
    error = result.error;
  } catch (cause) {
    rethrowQueryFailure(cause, 'affiliate link query failed');
  }

  return toolFromQuery(data, error, 'affiliate link query failed')?.go_slug;
}

export async function generateMetadata(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const tool = await getTool(params.slug);
  
  if (!tool) {
    return {
      title: 'Tool Not Found',
    };
  }

  return {
    title: `${tool.name} - ${tool.tagline || 'AI Tool'}`,
    description: tool.description || tool.tagline,
    alternates: { canonical: `/tools/${tool.slug}` },
    ...((tool as any)._preview_fixture ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function ToolPage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const tool = await getTool(params.slug);

  if (!tool) {
    notFound();
  }

  const categories = (tool.tool_categories as any[])?.map(tc => tc.categories).filter(Boolean) || [];
  const primaryCategory = (tool.tool_categories as any[])?.find(tc => tc.is_primary)?.categories;
  const isPreviewSample = Boolean((tool as any)._preview_fixture);
  const affiliateSlug = isPreviewSample ? undefined : await getAffiliateLink(tool.id);
  const isSponsored = isPreviewSample ? false : await isToolSponsored(tool.id);
  const inA11yCategory = (tool.tags || []).includes(A11Y_CATEGORY_SLUG);
  const a11yNotes = await getA11yNotesForTool(tool.id);

  const breadcrumbs = generateBreadcrumbSchema([
    { name: 'Home', url: '/' },
    { name: 'Tools', url: '/tools' },
    { name: tool.name, url: `/tools/${tool.slug}` }
  ]);

  const toolSchema = generateToolSchema(tool, categories);

  const visitUrl = `/go/${affiliateSlug || tool.slug}?from=${encodeURIComponent(`/tools/${tool.slug}`)}`;
  const isAffiliate = !!affiliateSlug;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbs) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(toolSchema) }}
      />

      <div className="scroll-mt-16">
        <section className="py-10 md:py-14">
          <div className="container-max">
            {isPreviewSample ? <A11yPreviewBanner /> : null}

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="mb-8">
              <ol className="flex items-center gap-2 text-sm">
                <li>
                  <Link href="/" className="text-soft hover:text-green focus-ring rounded inline-flex items-center min-h-11">
                    Home
                  </Link>
                </li>
                <li aria-hidden="true" className="text-soft">/</li>
                <li>
                  <Link href="/tools" className="text-soft hover:text-green focus-ring rounded inline-flex items-center min-h-11">
                    Tools
                  </Link>
                </li>
                <li aria-hidden="true" className="text-soft">/</li>
                <li aria-current="page" className="text-ink font-medium">
                  {tool.name}
                </li>
              </ol>
            </nav>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
              {/* Main Content */}
              <div className="lg:col-span-2">
                <div className="mb-6">
                  {isSponsored && (
                    <SponsoredLabel className="mb-3" />
                  )}
                  <h1 className="heading-page mb-1">{tool.name}</h1>
                  <OrangeSwoosh />
                  {tool.tagline && (
                    <p className="text-lead">{tool.tagline}</p>
                  )}
                  {/* Safety lines go right under the tagline, never in a footer. */}
                  {a11yNotes?.safetyLines ? (
                    <div className="mt-4"><A11ySafetyNote lines={a11yNotes.safetyLines} /></div>
                  ) : null}
                </div>

                {/* Categories */}
                {categories.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-6">
                    {categories.map((cat: Category) => (
                      <Link
                        key={cat.id}
                        href={`/category/${cat.slug}`}
                        className="badge-category hover:border-green transition-colors focus-ring min-h-[32px]"
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                )}

                {/* Description */}
                {tool.description && tool.description.trim() !== (tool.tagline || '').trim() && (
                  <div className="guide-prose mb-8">
                    <p>{tool.description}</p>
                  </div>
                )}

                {a11yNotes ? (
                  <A11yListingNotes notes={a11yNotes} />
                ) : inA11yCategory ? (
                  <section aria-labelledby="a11y-listing-notes-heading" className="mb-8">
                    <h2 id="a11y-listing-notes-heading" className="heading-3 mb-4">Accessibility notes</h2>
                    <p>We have not written accessibility notes for this tool yet.</p>
                  </section>
                ) : null}

                {/* Editorial Why */}
                {tool.editorial_why && (
                  <div className="note mb-8">
                    <h2 className="heading-3 mb-2">Why we picked this</h2>
                    <p className="text-ink">{tool.editorial_why}</p>
                  </div>
                )}

                {/* Features */}
                {tool.features && tool.features.length > 0 && (
                  <div className="mb-8">
                    <h2 className="heading-2 mb-4">Key features</h2>
                    <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {tool.features.map((feature: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2">
                          <Check className="w-4 h-4 mt-1 shrink-0 text-green-2" aria-hidden="true" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Platforms */}
                {tool.platforms && tool.platforms.length > 0 && (
                  <div className="mb-8">
                    <h2 className="heading-3 mb-3">Available on</h2>
                    <div className="flex flex-wrap gap-2">
                      {tool.platforms.map((platform: string, idx: number) => (
                        <span key={idx} className="badge bg-cream-2 text-soft border border-line">
                          {platform}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Sidebar */}
              <div className="lg:col-span-1">
                <div className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto space-y-6">
                  {/* Pricing Card */}
                  <div className="card !p-0 overflow-hidden">
                    <div
                      aria-hidden="true"
                      className="h-3 bg-leaf"
                      style={inA11yCategory ? { backgroundColor: '#E2D6BF' } : undefined}
                    />
                    <div className="p-6">
                    <h2 className="heading-3 mb-4">Pricing</h2>
                    
                    {tool.pricing_summary && (
                      <p className="text-2xl font-bold text-ink mb-2">
                        {tool.pricing_summary}
                      </p>
                    )}
                    
                    {tool.has_free_tier === true && (
                      inA11yCategory ? (
                        <span className="pill-neutral mb-4 whitespace-nowrap">
                          {tool.pricing_model === 'free' ? 'Free' : 'Has a free plan'}
                        </span>
                      ) : (
                        <span className="badge bg-leaf text-green border border-leaf-line mb-4 inline-block">
                          Free tier available
                        </span>
                      )
                    )}

                    {tool.pricing_model && (
                      <p className="text-sm text-soft mb-4">
                        {(() => { const m = tool.pricing_model.replace(/-/g, ' '); return m.charAt(0).toUpperCase() + m.slice(1); })()} pricing
                      </p>
                    )}

                    {tool.last_verified_at && (
                      <p className="text-xs text-soft mb-6">
                        Price checked {new Date(tool.last_verified_at).toLocaleDateString('en-US', { 
                          month: 'short', 
                          day: 'numeric', 
                          year: 'numeric',
                          timeZone: 'UTC'
                        })}
                      </p>
                    )}

                    {/* Paid link disclosure - must appear immediately ABOVE the Visit button */}
                    {isAffiliate && (
                      <p id="paid-note" className="text-sm text-orange-ink mb-2">
                        Paid link: we may earn a commission.{' '}
                        <Link href="/disclosure#paid-links" className="underline hover:text-ink">
                          How we make money
                        </Link>
                      </p>
                    )}

                    {isPreviewSample ? (
                      <p className="text-sm text-soft mb-3">{tool.source_url ? 'Review listing. See the source below for details.' : 'Preview sample: there is no outside link.'}</p>
                    ) : (
                      <>
                    {/* Visit Button */}
                    <a
                      href={visitUrl}
                      target="_blank"
                      rel={isAffiliate ? 'sponsored nofollow noopener' : 'nofollow noopener'}
                      className="btn-primary w-full flex items-center justify-center gap-2"
                      aria-describedby={isAffiliate ? 'paid-note' : undefined}
                    >
                      Visit {tool.name}
                      <span className="sr-only">{isAffiliate ? ' (paid link, opens in a new tab)' : ' (opens in new tab)'}</span>
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                      </>
                    )}

                    {/* Compare Button */}
                    <Link
                      href={`/compare?tools=${tool.slug}`}
                      className="btn-secondary w-full mt-3"
                    >
                      Compare with...
                    </Link>
                    </div>
                  </div>

                  {/* Last Verified */}
                  {tool.source_url && (
                    <div className="card">
                      <h3 className="heading-3 mb-2">Source</h3>
                      <a
                        href={tool.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-green hover:underline focus-ring rounded"
                      >
                        {isPreviewSample ? 'Read the review source' : /\/(pricing|plans|price)(\/|$|\?)/i.test(tool.source_url)
                          ? 'Official pricing page'
                          : 'Official site'}
                        <span className="sr-only"> (opens in new tab)</span>
                        <ExternalLink className="inline h-3.5 w-3.5 ml-1 -mt-0.5" aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {(a11yNotes || (tool.tags || []).includes(A11Y_CATEGORY_SLUG)) ? <A11yReportBlock page={tool.name} headingId="a11y-listing-report-heading" /> : null}

            {/* Back to tools */}
            <div className="mt-12 pt-12 border-t border-line">
              <Link href="/tools" className="inline-flex items-center gap-2 text-green font-semibold underline underline-offset-4 focus-ring rounded">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to all tools
              </Link>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
