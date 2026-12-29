import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import FriendRunCard from "../../../components/FriendRunCard";
import MarketingNav from "../../../components/MarketingNav";
import SiteFooter from "../../../components/SiteFooter";
import { KM_PER_MI } from "../../../lib/distance";
import { kv } from "../../../lib/kv";
import { friendRun } from "../../../lib/sharedRoutes";

const load = cache((id: string) => friendRun(kv(), id));

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const run = await load((await params).id);
  if (!run) return { title: "Not found" };
  const title = "Run it with me?";
  const description = `${run.title ? `${run.title}. ` : ""}${(run.km / KM_PER_MI).toFixed(1)} miles${run.city ? ` in ${run.city}` : ""}.`;
  return {
    title,
    description,
    openGraph: { type: "website", siteName: "PaceCasso", title, description },
    twitter: { card: "summary_large_image", title, description },
    // sent from one runner to another, not for search engines
    robots: { index: false, follow: true },
  };
}

/** what a friend sees who got a "Send to a friend" link */
export default async function FriendRunPage({ params }: Props) {
  const run = await load((await params).id);
  if (!run) notFound();
  return (
    <>
      <MarketingNav />
      <main className="min-h-[70dvh] bg-pace-warm px-[clamp(1rem,4vw,2.5rem)] py-6 font-dm text-pace-ink sm:py-10">
        <div className="mx-auto max-w-lg">
          <h1 className="text-center font-pace-heading text-3xl uppercase tracking-wide text-pace-blue sm:text-4xl">Run it with me?</h1>
          <FriendRunCard run={run} />
          <p className="mt-5 text-center text-sm">
            Want your own?{" "}
            <Link href="/create" className="font-semibold text-pace-blue underline underline-offset-2">
              Turn a picture into a run
            </Link>
          </p>
          <p className="mt-3 text-center text-[10px] text-pace-muted">Map: Esri, HERE, Garmin, © OpenStreetMap contributors</p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
