import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { generateOrganizationSchema, generateWebSiteSchema, safeJsonLd } from '@/lib/json-ld';
import { HomeSponsoredRow } from '@/components/HomeSponsoredRow';
import { HomeDiscovery } from '@/components/HomeDiscovery';
import { isAffiliateLive } from '@/lib/site-config';
import './discovery.css';

// Revalidate every 60 seconds so sponsored placements appear/disappear on time.
export const revalidate = 60;

async function getToolsCount(): Promise<number> {
  const { count, error } = await supabase
    .from('tools')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'published');
  return error ? 0 : count || 0;
}

export const metadata = {
  title: 'AI One Stop Shop - AI that fits your life',
  description: 'Curated AI tools directory. No fake ratings, no paid rankings. Find the right tool for your work and budget.',
  alternates: { canonical: '/' },
};

export default async function HomePage() {
  const toolsCount = await getToolsCount();
  return (
    <div className="discovery-home scroll-mt-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(generateOrganizationSchema()) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(generateWebSiteSchema()) }} />
      <HomeDiscovery toolsCount={toolsCount} />
      <section className="discovery-wrap discovery-section" aria-labelledby="business-guides-title">
        <h2 id="business-guides-title" className="!text-[clamp(1.8rem,3vw,2.65rem)]">Starting AI in your business?</h2>
        <ul role="list" className="grid sm:grid-cols-3 gap-4 list-none m-0 p-0">
          <li><Link href="/finder?situation=business" className="inline-flex items-center min-h-[44px] underline">Find tools for my business</Link></li>
          <li><Link href="/guides/where-should-a-trades-business-start-with-ai" className="inline-flex items-center min-h-[44px] underline">AI for trades businesses</Link></li>
          <li><Link href="/guides/where-should-a-real-estate-agent-start-with-ai" className="inline-flex items-center min-h-[44px] underline">AI for real estate agents</Link></li>
        </ul>
      </section>
      <HomeSponsoredRow />
      <section className="discovery-honesty" aria-label="Our editorial promise">
        <div className="discovery-wrap discovery-honesty-grid">
          <blockquote>The best AI tools don’t replace you. They give you more time for the work only you can do.</blockquote>
          <div className="space-y-4">
            <p>We list {toolsCount > 0 ? `${toolsCount} AI tools` : 'AI tools'} with listed prices and the date we last checked them. No fake ratings, no made-up numbers.</p>
            <p>{isAffiliateLive()
              ? 'Some links are paid links. If you sign up through one, the tool maker may pay us. You pay the same, and it never changes the order.'
              : 'Sponsored spots are clearly labeled and kept apart from our list. Paying us never changes the order.'}</p>
            <p><Link href="/how-we-rank">How we rank</Link> · <Link href="/disclosure">Our disclosure</Link></p>
          </div>
        </div>
      </section>
    </div>
  );
}
