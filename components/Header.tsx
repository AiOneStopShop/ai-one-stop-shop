'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import { Menu, X } from 'lucide-react';

export function Header() {
  const isHome = usePathname() === '/';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    if (mobileMenuOpen) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [mobileMenuOpen]);

  return (
    <>
      <nav aria-label="Skip links">
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
      </nav>
      
      <header className={`sticky top-0 z-40 border-b ${isHome ? "bg-[#FAF9F1] border-[#CCD8C9]" : "bg-cream border-line"}`}>
        <div className="container-max">
          <div className={`flex items-center justify-between gap-3 ${isHome ? "min-h-[72px] md:min-h-[80px]" : "min-h-[68px]"}`}>
            {/* Logo */}
            <Link 
              href="/" 
              className="flex items-center focus-ring rounded-lg px-2 py-1"
              aria-label="AI One Stop Shop - Home"
            >
              {isHome ? (
                <span className="flex items-center gap-2 text-[#113E33] font-bold whitespace-nowrap" style={{ fontFamily: 'Georgia, serif' }}>
                  <span className="grid place-items-center rounded-full w-9 h-9 bg-[#113E33] text-[#F7D583] text-2xl" aria-hidden="true">✦</span>
                  <span className="text-[1.05rem] sm:text-xl tracking-tight">AI One Stop <span className="text-[#BD472B]">Shop</span></span>
                </span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/logo-header.svg" alt="AI One Stop Shop" width={238} height={40} className="h-8 w-auto md:h-10" />
              )}
            </Link>

            {/* Compact homepage navigation; preserve full navigation on every other route. */}
            {isHome ? (
              <>
                <nav className="hidden lg:flex items-center gap-5 font-semibold text-[#113E33]" aria-label="Main navigation">
                  <Link href="/tools" className="inline-flex items-center min-h-[44px] hover:underline focus-ring">Explore</Link>
                  <Link href="/guides" className="inline-flex items-center min-h-[44px] hover:underline focus-ring">Guides</Link>
                  <Link href="/compare" className="inline-flex items-center min-h-[44px] hover:underline focus-ring">Compare</Link>
                </nav>
                <Link href="/#finder" className="hidden lg:inline-flex items-center min-h-[44px] px-5 rounded-full border border-[#113E33] font-bold text-[#113E33] hover:bg-[#E9EFE4] focus-ring">Find my tools</Link>
              </>
            ) : (
            <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
              <Link 
                href="/tools" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded-full px-3 py-2 inline-flex items-center min-h-[44px]"
              >
                Tools
              </Link>
              <Link 
                href="/categories" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded-full px-3 py-2 inline-flex items-center min-h-[44px]"
              >
                Categories
              </Link>
              <Link 
                href="/personas" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded-full px-3 py-2 inline-flex items-center min-h-[44px]"
              >
                Personas
              </Link>
              <Link 
                href="/guides" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded-full px-3 py-2 inline-flex items-center min-h-[44px]"
              >
                Guides
              </Link>
              <Link 
                href="/budget" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded-full px-3 py-2 inline-flex items-center min-h-[44px]"
              >
                Budget
              </Link>
              <Link 
                href="/compare" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded-full px-3 py-2 inline-flex items-center min-h-[44px]"
              >
                Compare
              </Link>
              <Link 
                href="/finder" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded-full px-3 py-2 inline-flex items-center min-h-[44px]"
              >
                Finder
              </Link>
              <Link 
                href="/about" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded-full px-3 py-2 inline-flex items-center min-h-[44px]"
              >
                About
              </Link>
            </nav>
            )}

            {/* Mobile Menu Button */}
            <button
              ref={menuButtonRef}
              type="button"
              className="lg:hidden min-h-11 min-w-11 grid place-items-center p-2 focus-ring rounded-lg"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-menu"
            >
              {mobileMenuOpen ? (
                <X className="h-6 w-6" aria-hidden="true" />
              ) : (
                <Menu className="h-6 w-6" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <nav 
            id="mobile-menu"
            className="lg:hidden border-t border-line bg-cream"
            aria-label="Mobile navigation"
          >
            <div className="container-max py-4 flex flex-col gap-4">
              <Link 
                href="/tools" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded px-3 py-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                Tools
              </Link>
              <Link 
                href="/categories" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded px-3 py-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                Categories
              </Link>
              <Link 
                href="/personas" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded px-3 py-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                Personas
              </Link>
              <Link 
                href="/guides" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded px-3 py-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                Guides
              </Link>
              <Link 
                href="/budget" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded px-3 py-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                Budget
              </Link>
              <Link 
                href="/compare" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded px-3 py-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                Compare
              </Link>
              <Link 
                href="/finder" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded px-3 py-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                Finder
              </Link>
              <Link 
                href="/about" 
                className="text-ink hover:bg-cream-2 transition-colors focus-ring rounded px-3 py-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                About
              </Link>
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
