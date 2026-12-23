import {LibraryNav} from '@/components/LibraryNav';
import {reviewedPlan,planLabel} from '@/lib/plan-evidence';
import Link from 'next/link';
import { PageIntro } from '@/components/PageIntro';
import { notFound, redirect } from 'next/navigation';
import { CatalogPager } from '@/components/CatalogPager';
import { PaidVisitLink } from '@/components/PaidVisitLink';
import { CategorySpotlight } from '@/components/CategorySpotlight';
import { getActiveAffiliateGoSlugs, toolHasAffiliate } from '@/lib/affiliate-links';
import { generateItemListSchema, generateBreadcrumbSchema, safeJsonLd } from '@/lib/json-ld';
import { getCategoryBySlug, planFilteredDirectory, listPublishedTools, searchPublishedCatalog } from '@/lib/search-catalog';
import { getCategorySpotlight } from '@/lib/sponsor-placements';
import { applyFallbackTaxonomy, taxonomyFallbackCategories } from '@/lib/taxonomy-fallback';
import { fallbackTools } from '@/lib/fallback-data';
import { A11yCategoryNotes, A11yFilterForm, A11yNeedNav, A11yPreviewBanner, A11yReportBlock, A11ySafetyNote } from '@/components/A11yCategory';
import {
  a11yFilterParams,
  a11yNeedLabelsForTags,
  a11yResultsHeading,
  a11yWorksOnText,
  getCategoryPageCopy,
  hasActiveA11yFilters,
  parseA11yFilters,
  type A11yFilters,
} from '@/lib/a11y-category';
import { getA11yNotesForTools } from '@/lib/a11y-notes';
import { A11Y_FIXTURE_CATEGORY_ID, listA11yFixtureTools } from '@/lib/a11y-preview-fixture';
import {
  CATALOG_PAGE_SIZE,
  CATEGORY_ALIASES,
  parseCategorySort,
  parsePage,
} from '@/lib/taxonomy';

// Revalidate every 5 minutes so category spotlights end on time
export const revalidate = 300;

function hrefFor(slug: string, page: number, sort: string, free: boolean, price: string, a11y?: A11yFilters | null) {
  const params = a11y ? a11yFilterParams(a11y) : new URLSearchParams();
  if (page > 1) params.set('page', String(page));
  if (sort !== 'relevance') params.set('sort', sort);
  if (free) params.set('free', '1');
  if (price && price !== 'all') params.set('price', price);
  const qs = params.toString();
  return qs ? `/category/${slug}?${qs}` : `/category/${slug}`;
}

export async function generateStaticParams() {
  const categories = taxonomyFallbackCategories();
  return categories.map((category) => ({ slug: category.slug }));
}

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const category = await getCategoryBySlug(slug);
  if (!category) return { title: 'Category Not Found' };
  const copy = getCategoryPageCopy(category);
  return {
    title: copy.metaTitle,
    description: copy.description || `Discover AI tools for ${category.name.toLowerCase()}`,
    alternates: { canonical: `/category/${category.slug}` },
    // The preview sample must never be indexed.
    ...(category.id === A11Y_FIXTURE_CATEGORY_ID ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function CategoryPage(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; sort?: string; free?: string; price?: string; [key: string]: string | string[] | undefined }>;
}) {
  const { slug } = await props.params;
  const searchParams = await props.searchParams;
  const alias = CATEGORY_ALIASES[slug];
  if (alias && alias !== slug) {
    redirect(`/category/${alias}`);
  }

  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  const copy = getCategoryPageCopy(category);
  const a11yFilters = copy.accessibility ? parseA11yFilters(searchParams) : null;

  // Categories that must not be ranked (accessibility) show no sponsor spotlight.
  const spotlight = copy.unranked ? null : await getCategorySpotlight(category.id);

  const page = parsePage(searchParams.page);
  const sort = parseCategorySort(typeof searchParams.sort === 'string' ? searchParams.sort : undefined);
  const free = searchParams.free === '1';
  const price = typeof searchParams.price === 'string' && searchParams.price !== 'all' ? searchParams.price : '';
  const offset = (page - 1) * CATALOG_PAGE_SIZE;

  const reviewedFilter=!copy.accessibility && (free || !!price || sort==='free');
  let listed: any;
  if (category.id === A11Y_FIXTURE_CATEGORY_ID && a11yFilters) {
    // Preview sample (no database row yet). Never reached on production.
    listed = listA11yFixtureTools(a11yFilters, CATALOG_PAGE_SIZE, offset);
  } else if (reviewedFilter) {
    listed=await planFilteredDirectory({category:category.slug,freeOnly:free,price:price||'all',
      sort:copy.unranked && sort==='relevance'?'name':sort,offset,limit:CATALOG_PAGE_SIZE});
  } else {
    listed = await listPublishedTools({
      category: category.slug,
      freeOnly: copy.accessibility ? false : free,
      price: copy.accessibility ? null : price || null,
      // Unranked categories list A to Z by default instead of by editorial score.
      sort: copy.unranked && sort === 'relevance' ? 'name' : sort,
      a11y: a11yFilters || undefined,
      limit: CATALOG_PAGE_SIZE,
      offset,
    });
  }

  if (copy.accessibility) {
    // Never fall back to an unfiltered search here: it would ignore the filters and show wrong tools.
    listed = listed || { tools: [], total: 0, publishedCount: 0, suggestionPool: [] };
  } else if (!reviewedFilter && (!listed || listed.total === 0)) {
    const fallback = searchPublishedCatalog({
      category: category.slug,
      freeOnly: free,
      price: price || null,
      sort,
      limit: CATALOG_PAGE_SIZE,
      offset: (page - 1) * CATALOG_PAGE_SIZE,
    });
    listed = await fallback;
    if (listed.total === 0) {
      const local = fallbackTools
        .filter((tool) => tool.status === 'published')
        .map(applyFallbackTaxonomy)
        .filter((tool) => (tool.tool_categories || []).some((rel: any) => rel.categories?.slug === category.slug));
      listed = {
        tools: local.slice((page - 1) * CATALOG_PAGE_SIZE, page * CATALOG_PAGE_SIZE),
        total: local.length,
        publishedCount: local.length,
        suggestionPool: [],
      };
    }
  }

  listed.tools=listed.tools.map((item:any)=>reviewedPlan(item));


  // A page number past the last page sends the visitor back to page 1 with the same filters.
  if (copy.accessibility && a11yFilters && page > 1 && listed.total > 0 && offset >= listed.total) {
    redirect(hrefFor(category.slug, 1, sort, free, price, a11yFilters));
  }

  const affiliates = await getActiveAffiliateGoSlugs();
  // Accessibility only: tool cards sit one level under the "results" heading.
  const CardHeading = copy.accessibility ? 'h3' : 'h2';
  const showRanks = !copy.unranked && sort === 'relevance' && listed.tools.some((tool: any) => tool.editorial_score != null);
  const a11yNotes = copy.accessibility
    ? await getA11yNotesForTools(listed.tools.map((tool: any) => tool.id).filter(Boolean))
    : null;

  const breadcrumbs = generateBreadcrumbSchema([
    { name: 'Home', url: '/' },
    { name: 'Categories', url: '/categories' },
    { name: category.name, url: `/category/${category.slug}` },
  ]);

  const itemList = generateItemListSchema(
    copy.accessibility ? copy.heading : `Best ${category.name} AI Tools`,
    copy.description || '',
    listed.tools.map((tool: any) => ({
      name: tool.name,
      url: `/tools/${tool.slug}`,
      description: tool.tagline || '',
    }))
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbs) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(itemList) }} />

      <div className={copy.accessibility ? 'scroll-mt-16 a11y-compact-mobile' : 'scroll-mt-16'}>
        <PageIntro
          above={
            <nav aria-label="Breadcrumb">
              <ol className="flex items-center gap-2 text-sm">
                <li>
                  <Link href="/" className="text-soft hover:text-green focus-ring rounded inline-flex items-center min-h-11">Home</Link>
                </li>
                <li aria-hidden="true" className="text-soft">/</li>
                <li>
                  <Link href="/categories" className="text-soft hover:text-green focus-ring rounded inline-flex items-center min-h-11">Categories</Link>
                </li>
                <li aria-hidden="true" className="text-soft">/</li>
                <li aria-current="page" className="text-ink font-medium">{category.name}</li>
              </ol>
            </nav>
          }
          title={copy.accessibility ? copy.heading : <>Best {category.name} AI tools</>}
          accent="notebook"
          compactMobile={copy.accessibility}
          hideAccentOnMobile={copy.accessibility}
          lead={
            copy.accessibility ? (
              <>
                <nav aria-label="Tool shortcuts" className="flex flex-wrap gap-x-5 text-base font-semibold text-green">
                  <a href="#filter-toggle" className="inline-flex min-h-11 items-center underline focus-ring md:hidden">Jump to filters</a>
                  <a href="#assistive-filter-body" className="hidden min-h-11 items-center underline focus-ring md:inline-flex">Jump to filters</a>
                  <a href="#results" className="inline-flex min-h-11 items-center underline focus-ring">Jump to results</a>
                </nav>
                {copy.description}
                <span className="block text-soft mt-2">{listed.total} {listed.total === 1 ? 'tool' : 'tools'}</span>
              </>
            ) : (
              <>{copy.description ? <>{copy.description} </> : null}<span className="text-soft">{listed.total} {listed.total === 1 ? 'tool' : 'tools'}</span></>
            )
          }
        />
        <section className={copy.accessibility ? 'py-2 md:py-12' : 'py-10 md:py-12'}>
          <div className="library-shelf container-max">
            <LibraryNav active="/categories"/>
            {/* Category Spotlight */}
            {spotlight && <CategorySpotlight placement={spotlight} />}

            {copy.accessibility && category.id === A11Y_FIXTURE_CATEGORY_ID ? <A11yPreviewBanner /> : null}

            {copy.accessibility && a11yFilters ? (
              <>
                <A11yCategoryNotes />
                <A11yNeedNav filters={a11yFilters} sort={sort} />
                <A11yFilterForm filters={a11yFilters} sort={sort} />
              </>
            ) : (
            <form method="get" className="card mb-8 grid gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="sort" className="block text-sm font-medium mb-2">Sort</label>
                <select id="sort" name="sort" defaultValue={sort} className="w-full px-3 py-2 border border-soft rounded-xl focus-ring bg-white min-h-12">
                  <option value="relevance">Relevance</option>
                  <option value="free">Free first</option>
                  <option value="newest">Newest</option>
                </select>
              </div>
              <div>
                <label htmlFor="price" className="block text-sm font-medium mb-2">Pricing</label>
                <select id="price" name="price" defaultValue={price || 'all'} className="w-full px-3 py-2 border border-soft rounded-xl focus-ring bg-white min-h-12">
                  <option value="all">All pricing</option>
                  <option value="free">Free</option>
                  <option value="subscription">Subscription</option>
                  <option value="pay-per-use">Pay per use</option>
                </select>
              </div>
              <label className="flex items-center gap-3 min-h-11 md:mt-7">
                <input type="checkbox" name="free" value="1" defaultChecked={free} />
                Free tier
              </label>
              <button type="submit" className="btn-primary md:col-span-3 w-fit">Apply filters</button>
            </form>
            )}

            {copy.accessibility && a11yFilters ? (
              <h2 id="results" tabIndex={-1} className="heading-3 mb-4 scroll-mt-24 focus-ring rounded">
                {a11yResultsHeading(listed.total, hasActiveA11yFilters(a11yFilters), sort)}
              </h2>
            ) : null}

            {listed.tools.length > 0 ? (
              <ol className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 list-none p-0">
                {listed.tools.map((tool: any, index: number) => (
                  <li key={tool.id || tool.slug} className="card">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        {showRanks && (
                          <span className="text-green font-bold" aria-hidden="true">
                            #{(page - 1) * CATALOG_PAGE_SIZE + index + 1}
                          </span>
                        )}
                        <CardHeading className="heading-3">
                          <Link href={`/tools/${tool.slug}`} className="hover:text-green focus-ring rounded">
                            {tool.name}
                          </Link>
                        </CardHeading>
                      </div>
                      <span className="pill-neutral text-sm">{planLabel(tool)}</span>
                    </div>
                    {tool.tagline && <p className={`text-soft mb-3 ${copy.accessibility ? '' : 'line-clamp-2'}`}>{tool.tagline}</p>}
                    {copy.accessibility && a11yNotes?.get(tool.id)?.safetyLines ? (
                      <A11ySafetyNote lines={a11yNotes.get(tool.id)!.safetyLines!} />
                    ) : null}
                    {copy.accessibility && a11yNeedLabelsForTags(tool.tags).length > 0 ? (
                      <p className="text-sm text-soft mb-3">Listed under: {a11yNeedLabelsForTags(tool.tags).join(', ')}</p>
                    ) : null}
                    {copy.accessibility ? (
                      <p className="text-sm text-soft mb-3">{a11yWorksOnText(tool.platforms)}</p>
                    ) : null}
                    {tool.pricing_summary && (
                      <p className="text-sm font-medium text-ink mb-4">{tool.pricing_summary}</p>
                    )}
                    <div className="space-y-3">
                      {tool._preview_fixture ? null : (
                        <PaidVisitLink
                          slug={tool.slug}
                          name={tool.name}
                          paid={toolHasAffiliate(affiliates, tool.slug)}
                          goSlug={affiliates[tool.slug]}
                        />
                      )}
                      <Link
                        href={`/tools/${tool.slug}`}
                        className="btn-secondary w-full"
                        aria-label={copy.accessibility ? `View details: ${tool.name}` : undefined}
                      >
                        View details
                      </Link>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="text-center py-12 bg-cream rounded-xl">
                <p className="text-lg text-soft mb-4">
                  {copy.accessibility && a11yFilters && hasActiveA11yFilters(a11yFilters)
                    ? 'No tools match all of those filters. Try removing one filter, or clear them all to see every tool in this category.'
                    : 'No tools in this category match those filters.'}
                </p>
                {copy.accessibility && a11yFilters && hasActiveA11yFilters(a11yFilters) ? (
                  <Link href={`/category/${category.slug}`} className="text-green font-medium underline underline-offset-4 focus-ring rounded inline-flex items-center min-h-11">Clear all filters</Link>
                ) : (
                  <Link href="/tools" className="text-green hover:underline focus-ring rounded">Browse all tools</Link>
                )}
              </div>
            )}

            <CatalogPager
              page={page}
              total={listed.total}
              hrefForPage={(nextPage) => hrefFor(category.slug, nextPage, sort, free, price, a11yFilters)}
            />

            {copy.unranked ? (
              <div className="mt-16 bg-card border border-green rounded-xl p-8">
                <h2 className="heading-2 mb-4">How we list these tools</h2>
                <p className="text-lg mb-4">
                  By default we list these tools in A to Z order, not by rank. A tool can appear under more than one need.
                </p>
                <Link href="/disclosure" className="text-green font-medium hover:underline focus-ring rounded inline-flex items-center min-h-11">
                  How we make money
                </Link>
              </div>
            ) : (
            <div className="mt-16 bg-card border border-green rounded-xl p-8">
              <h2 className="heading-2 mb-4">How we chose these tools</h2>
              <p className="text-lg mb-4">
                We review each tool&apos;s public pricing and features. A tool can appear in more than one category.
              </p>
              <Link href="/how-we-rank" className="text-green font-medium hover:underline focus-ring rounded">
                Read our full ranking method
              </Link>
            </div>
            )}
            {copy.accessibility ? <A11yReportBlock page={copy.heading} /> : null}
          </div>
        </section>
      </div>
    </>
  );
}
