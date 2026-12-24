import { isA11yPreviewFixtureEnabled } from '@/lib/a11y-preview-fixture';
import { getCategories } from '@/lib/search-catalog';
import { A11Y_CATEGORY_SLUG } from '@/lib/a11y-category';
import Link from 'next/link';
import { generateOrganizationSchema, generateWebSiteSchema, safeJsonLd } from '@/lib/json-ld';
import './discovery.css';

import { GraceHero } from '@/components/GraceHero';
import { Sparkles } from 'lucide-react';
export const revalidate = 60;

export const metadata = {
  title: 'AI One Stop Shop - AI that fits your life',
  description: 'Curated AI tools directory. No fake ratings, no paid rankings. Find the right tool for your work and budget.',
  alternates: { canonical: '/' },
};

export default async function HomePage() {
  const categories = await getCategories();
  // Match the public category index. Preview-only sample tools stay unlisted.
  const assistiveToolsListed = categories.some((category: { slug: string }) => category.slug === A11Y_CATEGORY_SLUG);
  return (
    <div className="discovery-home scroll-mt-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(generateOrganizationSchema()) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(generateWebSiteSchema()) }} />
      {(assistiveToolsListed || isA11yPreviewFixtureEnabled()) && (
        <nav aria-label="Assistive tools" className="bg-[#E9EFE4]">
          <div className="discovery-wrap">
            <Link
              href={`/category/${A11Y_CATEGORY_SLUG}`}
              className="flex min-h-[48px] flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-lg py-3 text-center text-[#113E33] focus-ring"
            >
              <span className="font-bold underline underline-offset-4">{!assistiveToolsListed && (process.env.NEXT_PUBLIC_CATALOG_REVIEW === '1' ? 'Under review · ' : 'Preview with sample listings: ')}Accessibility &amp; assistive AI tools</span>
              <span className="text-sm">Explore tools for seeing, hearing, communication, mobility, focus and learning.</span>
            </Link>
          </div>
        </nav>
      )}
      <section className="discovery-wrap text-center pt-9" aria-labelledby="discovery-title">
          <p className="discovery-kicker justify-center"><Sparkles size={18} aria-hidden="true" /> A beginner-friendly AI tool directory</p>
          <h1 id="discovery-title">Find AI for<br />your <em>real life.</em></h1>
          <p className="discovery-lead mx-auto">Tell us what you want to do. We’ll help you find a tool that fits your task, your experience and your budget.</p>
      </section>
      <style>{`
        .grace-copy > #grace-title {font-size:clamp(2rem,3.4vw,3.4rem);text-wrap:balance;margin-bottom:14px}
        #grace-title em {color:#bd472b}
        @media(max-width:800px){.grace-copy{text-align:center}.grace-options{justify-content:center}}
      `}</style>
      <GraceHero preview={process.env.VERCEL_ENV==='preview'} />
    </div>
  );
}
