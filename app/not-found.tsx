import Link from "next/link";
import MarketingNav from "../components/MarketingNav";
import SiteFooter from "../components/SiteFooter";

export default function NotFound() {
  return (
    <>
      <MarketingNav />
      <main className="min-h-[50dvh] bg-pace-warm px-[clamp(1rem,4vw,2.5rem)] py-10 text-center font-dm text-pace-ink">
        <h1 className="font-pace-heading text-3xl uppercase tracking-wide text-pace-blue sm:text-4xl">Wrong turn</h1>
        <p className="mt-3 text-base">There is no page here.</p>
        <Link href="/gallery" className="pace-btn-primary mt-6 inline-block px-6 py-3 text-sm">
          See the Gallery
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
