import type { Metadata } from "next";
import Link from "next/link";
import MarketingNav from "../../components/MarketingNav";
import SiteFooter from "../../components/SiteFooter";

export const metadata: Metadata = { title: "Turn off emails", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** where "Turn them off" in our emails goes (lib/noticeMail.ts) */
export default async function EmailsOffPage({ searchParams }: { searchParams: Promise<{ u?: string; k?: string; done?: string }> }) {
  const { u, k, done } = await searchParams;
  const ask = typeof u === "string" && typeof k === "string";
  return (
    <>
      <MarketingNav />
      <main className="min-h-[60dvh] bg-pace-warm px-[clamp(1rem,4vw,2.5rem)] py-10 font-dm text-pace-ink">
        <div className="mx-auto max-w-xl">
          <h1 className="font-pace-heading text-3xl uppercase tracking-wide text-pace-blue">{done ? "They're off" : "Turn off emails"}</h1>
          <p className="mt-3 text-base">
            {done ? "No more emails about likes and runs. Change your mind any time on your profile." : ask ? "Stop the emails about likes and runs?" : "That link didn't work. You can turn them off on your profile."}
          </p>
          {!done && ask ? (
            <form method="post" action={`/api/emails-off?${new URLSearchParams({ u, k })}`} className="mt-5">
              <button type="submit" className="pace-btn-primary px-8">
                Turn them off
              </button>
            </form>
          ) : (
            <Link href="/profile" className="pace-btn-ghost mt-5 px-8">
              My profile
            </Link>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
