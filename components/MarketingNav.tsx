import Link from "next/link";
import BrandLogo from "./BrandLogo";
import InstallAppButton from "./InstallAppButton";
import { FACEBOOK, INSTAGRAM, TIKTOK } from "../lib/siteConfig";

const CTA_CLASS =
  "pace-btn-primary order-2 shrink-0 rounded px-4 py-2 text-sm font-bold uppercase tracking-wide sm:px-6 sm:text-base lg:order-3";

const ICON_CLASS =
  "inline-flex h-10 w-8 shrink-0 items-center justify-center rounded-full text-pace-ink transition hover:text-pace-yellow";

/**
 * Same structure as `public/landing.html` nav: logo, centered links, yellow CTA.
 *
 * `cta` replaces the yellow button. /draw uses it: there a link to /draw itself
 * would look broken in the middle of uploading a logo.
 */
export default function MarketingNav({ cta }: { cta?: { href: string; label: string } }) {
  // fixed to the top on wide screens only: on a phone the two-row header is
  // 170 px, a quarter of the screen, and it covered the page while scrolling.
  // Not on /draw (the page that passes `cta`): there the 170 px bar hid the
  // top of the result maps on a laptop screen (Nov 24 blind review).
  return (
    <header className={`z-50 bg-pace-white shadow-sm ${cta ? "" : "lg:sticky lg:top-0"}`}>
      <div className="pace-app-nav flex flex-wrap items-center justify-between gap-x-2 gap-y-1 sm:gap-x-4 sm:gap-y-3">
        <Link
          href="/landing.html"

          prefetch={false}
          className="inline-block shrink-0 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-pace-yellow focus-visible:ring-offset-2"
          aria-label="PaceCasso home"
        >
          {/* small on a phone: the header was a fifth of the screen (Dec 29 review) */}
          <BrandLogo className="h-[3.25rem] w-auto max-w-[min(620px,94vw)] object-contain object-left sm:h-[clamp(5.5rem,17vw,9.5rem)]" />
        </Link>
        {/* on a phone there is no room up here for Install app: it is in the footer there */}
        <nav
          className="order-3 flex w-full flex-wrap items-center justify-center gap-x-[clamp(0.6rem,2.2vw,2rem)] gap-y-2 border-t border-pace-line pt-1 sm:pt-3 lg:order-1 lg:flex-1 lg:w-auto lg:border-t-0 lg:pt-0"
          aria-label="Main"
        >
          <Link
            href="/landing.html"

            prefetch={false}
            // not on a phone: six links wrapped to a third row, and the logo is the home link there
            className="max-sm:hidden! pace-nav-link font-bebas text-[0.92rem] tracking-[0.08em] text-pace-ink transition hover:text-pace-yellow sm:text-[1.05rem] sm:tracking-[0.12em]"
          >
            Home
          </Link>
          {/* the yellow button, Create, leads to both: upload a picture, or draw on the map */}
          <Link
            href="/rewards"
            className="pace-nav-link font-bebas text-[0.92rem] tracking-[0.08em] text-pace-ink transition hover:text-pace-yellow sm:text-[1.05rem] sm:tracking-[0.12em]"
          >
            Rewards
          </Link>
          <Link
            href="/community"
            className="pace-nav-link font-bebas text-[0.92rem] tracking-[0.08em] text-pace-ink transition hover:text-pace-yellow sm:text-[1.05rem] sm:tracking-[0.12em]"
          >
            Community
          </Link>
          <Link
            href="/gallery"
            className="pace-nav-link font-bebas text-[0.92rem] tracking-[0.08em] text-pace-ink transition hover:text-pace-yellow sm:text-[1.05rem] sm:tracking-[0.12em]"
          >
            Gallery
          </Link>
          <Link
            href="/how"
            className="pace-nav-link font-bebas text-[0.92rem] tracking-[0.08em] text-pace-ink transition hover:text-pace-yellow sm:text-[1.05rem] sm:tracking-[0.12em]"
          >
            How It Works
          </Link>
          <Link
            href="/help"
            className="pace-nav-link font-bebas text-[0.92rem] tracking-[0.08em] text-pace-ink transition hover:text-pace-yellow sm:text-[1.05rem] sm:tracking-[0.12em]"
          >
            Help
          </Link>
          <InstallAppButton className="max-sm:hidden! pace-nav-link font-bebas text-[0.92rem] tracking-[0.08em] text-pace-blue transition hover:text-pace-yellow sm:text-[1.05rem] sm:tracking-[0.12em]" />
        </nav>
        <div className="order-2 ml-auto flex shrink-0 items-center sm:gap-1 lg:ml-0">
        <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer" aria-label="PaceCasso on Instagram" title="Instagram" className={ICON_CLASS}>
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.3" cy="6.7" r="1.2" fill="currentColor" stroke="none" /></svg>
        </a>
        <a href={FACEBOOK} target="_blank" rel="noopener noreferrer" aria-label="PaceCasso on Facebook" title="Facebook" className={ICON_CLASS}>
          <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden><path d="M13.5 22v-8h2.8l.5-3.4h-3.3V8.5c0-1 .4-1.7 1.8-1.7h1.6V3.7c-.3 0-1.3-.1-2.4-.1-2.6 0-4.3 1.5-4.3 4.4v2.6H7.3V14h2.9v8z" /></svg>
        </a>
        <a href={TIKTOK} target="_blank" rel="noopener noreferrer" aria-label="PaceCasso on TikTok" title="TikTok" className={ICON_CLASS}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" /></svg>
        </a>
        <Link href="/profile" aria-label="My profile" title="My profile" className={ICON_CLASS}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></svg>
        </Link>
        </div>
        {cta ? (
          // a plain link: the full page load also clears a half-made upload on the same page
          <a href={cta.href} className={CTA_CLASS}>
            {cta.label}
          </a>
        ) : (
          /* Ralph, Dec 26: just CREATE, and it leads to UPLOAD or DRAW */
          <Link href="/create" className={CTA_CLASS}>
            Create
          </Link>
        )}
      </div>
    </header>
  );
}
