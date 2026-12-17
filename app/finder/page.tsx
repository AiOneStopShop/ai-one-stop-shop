import { getActiveAffiliateGoSlugs } from '@/lib/affiliate-links';
import { PageJsonLd } from '@/components/PageJsonLd';
import { getPublishedCatalogTools } from '@/lib/catalog-tools';
import { buildFinderRecommendations } from '@/lib/finder-recommendations';
import FinderClient from './FinderClient';

export default async function FinderPage({
  searchParams,
}: {
  searchParams: Promise<{ situation?: string }>;
}) {
  const params = await searchParams;
  const [affiliates, catalog] = await Promise.all([getActiveAffiliateGoSlugs(), getPublishedCatalogTools()]);
  const recommendations = buildFinderRecommendations(catalog, params.situation);
  return (
    <>
      <PageJsonLd
        path="/finder"
        name="AI Tool Finder"
        description="Answer a few quick questions and get AI tools that fit your job and budget."
        type="WebApplication"
      />
      <FinderClient affiliates={affiliates} initialSituation={params.situation} recommendationsByAnswer={recommendations} />
    </>
  );
}
