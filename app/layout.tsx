import {LibraryReturn} from '@/components/LibraryReturn';
import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { CookieConsent } from '@/components/CookieConsent';
import { GlobalSearchShortcut } from '@/components/GlobalSearchShortcut';
import { getBrandUrl, getSiteUrl } from '@/lib/site-config';
import { SiteAnalytics } from '@/components/SiteAnalytics';
import Script from 'next/script';

const brandUrl = getBrandUrl();

const fraunces = localFont({
  src: './fonts/fraunces.woff2',
  variable: '--font-fraunces',
  weight: '100 900',
  display: 'swap',
  preload: true,
  adjustFontFallback: 'Times New Roman',
});

const sourceSans3 = localFont({
  src: './fonts/source-sans-3.woff2',
  variable: '--font-source-sans',
  weight: '200 900',
  display: 'swap',
  preload: true,
  adjustFontFallback: 'Arial',
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: 'AI One Stop Shop - Honest AI Tools Directory',
    template: '%s | AI One Stop Shop'
  },
  description: 'Curated AI tools directory. No fake ratings, no paid rankings.',
  keywords: ['AI tools', 'artificial intelligence', 'productivity', 'coding assistants', 'AI directory'],
  authors: brandUrl ? [{ name: 'oneTomorrow', url: brandUrl }] : [{ name: 'oneTomorrow' }],
  creator: 'oneTomorrow',
  publisher: 'AI One Stop Shop',
  // Title, description and URL are left out on purpose so every page's own
  // title/description flow into og:* and twitter:* tags (Next.js inherits them).
  // Share images come from app/opengraph-image.tsx + twitter-image.tsx (PNG via
  // next/og); guides get their own in app/guides/[slug]/. X/Facebook ignore SVG.
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'AI One Stop Shop',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${fraunces.variable} ${sourceSans3.variable}`}>
      <body className="min-h-screen bg-[#FBF4E6] text-[#22201B] font-source-sans antialiased">
        {/* Sets the banner offset class before paint. External file so static
            pages can use a CSP without a per-request nonce. Same logic as before. */}
        <Script src="/cookie-banner-boot.js" strategy="beforeInteractive" />
        <CookieConsent />
        <GlobalSearchShortcut />
        <Header />
        <main id="main" tabIndex={-1} className="min-h-screen focus:outline-none">
          <LibraryReturn/>
          {children}
        </main>
        <Footer />
        <SiteAnalytics />
      </body>
    </html>
  );
}
