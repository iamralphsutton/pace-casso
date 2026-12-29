import Link from "next/link";
import InstallAppButton from "./InstallAppButton";
import { SOCIAL_LINKS } from "../lib/siteConfig";

const PAGES = [
  ["/gallery", "Gallery"],
  ["/community", "Community"],
  ["/sponsors", "Sponsors"],
  ["/how", "How it works"],
  ["/help", "Help"],
  ["/privacy", "Privacy"],
  ["/privacy#disclaimer", "Disclaimer"],
  ["/contact", "Contact"],
] as const;
const link = "pace-tap text-pace-ink hover:underline";

/** The same footer on every page. public/landing.html has its own copy. */
export default function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-pace-line bg-pace-warm px-[clamp(1.25rem,4vw,2.5rem)] py-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center font-dm text-base text-pace-ink">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-x-5 gap-y-1">
        {PAGES.map(([href, label]) => (
          <Link key={href} href={href} className={link}>
            {label}
          </Link>
        ))}
        {/* Instagram and Facebook are icons in the header (Ralph, Dec 28) */}
        {SOCIAL_LINKS.filter((l) => l.label === "TikTok").map((l) => (
          <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className={link}>
            {l.label}
          </a>
        ))}
      </div>
      <InstallAppButton className="pace-btn-ghost pace-btn-ghost--sm mt-4 sm:hidden" />
      <p className="mt-3">© PaceCasso · Design. Run. Repeat.</p>
    </footer>
  );
}
