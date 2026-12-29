import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import MarketingNav from "../../../components/MarketingNav";
import SiteFooter from "../../../components/SiteFooter";
import { BadgeRow } from "../../../components/Badges";
import PcrCard, { Avatar } from "../../../components/PcrCard";
import { runLink } from "../../../lib/allRuns";
import { anyProfile } from "../../../lib/feed";
import { kv } from "../../../lib/kv";
import RouteMap from "../../../components/RouteMap";
import { FollowButton, LikeButton } from "../../../components/SocialButtons";
import { getViewer } from "../../../lib/viewer";
import { kmAndMiles } from "../../../lib/runMessages";

/** always read fresh: a page made private must be gone at once */
export const dynamic = "force-dynamic";

const load = cache((slug: string) => anyProfile(kv(), slug));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  return {
    title: p ? `${p.name}'s PCRs` : "Not found",
    description: "PaceCasso routes: logos and pictures run through real streets.",
    // shared by the person, not for search engines
    robots: { index: false, follow: true },
  };
}

export default async function PcrGalleryPage({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) notFound();
  const viewer = await getViewer(kv());
  const own = viewer?.slug === p.slug;
  const meters = p.runs.reduce((sum, r) => sum + r.runM, 0);
  return (
    <>
      <MarketingNav />
      <main className="min-h-[70dvh] bg-pace-warm px-[clamp(1rem,4vw,2.5rem)] py-10 font-dm text-pace-ink">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-center gap-4">
            <Avatar photo={p.photo} name={p.name} className="h-20 w-20 text-4xl sm:h-24 sm:w-24" />
            <div className="min-w-0">
              <h1 className="break-words font-pace-heading text-3xl uppercase tracking-wide text-pace-blue sm:text-4xl">{p.name}</h1>
              {p.city ? <p className="text-sm text-pace-muted">{p.city}</p> : null}
              <p className="mt-1 text-sm font-semibold">
                {p.runs.length} {p.runs.length === 1 ? "PCR" : "PCRs"}
                {meters ? ` · ${kmAndMiles(meters)}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                {own ? null : <FollowButton slug={p.slug} name={p.name} on={viewer?.follows.has(p.slug) ?? false} signedIn={Boolean(viewer)} />}
                {p.followers ? (
                  <span className="text-xs text-pace-muted">
                    {p.followers} {p.followers === 1 ? "follower" : "followers"}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          <BadgeRow runs={p.runs} art={p.art} likes={p.likes} first50={p.first50} months={p.months} />
          <p className="mt-4 text-xs text-pace-muted">PCR = a PaceCasso route they actually ran.</p>
          {p.runs.length ? (
            <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {p.runs.map((r) => (
                <PcrCard key={r.id} run={r} href={runLink(r.routeId)}>
                  <LikeButton owner={p.slug} item={r.id} what={r.title} count={r.likes ?? 0} on={viewer?.liked.has(`${p.slug}:${r.id}`) ?? false} signedIn={Boolean(viewer)} own={own} className="-ml-2 self-start" />
                </PcrCard>
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-sm">No PCRs here yet.</p>
          )}
          {p.routes?.length ? (
            <section>
              <h2 className="mt-10 font-pace-heading text-xl uppercase tracking-wide">Routes they made</h2>
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {p.routes.map((r, i) => (
                  <li key={i} className="flex flex-col overflow-hidden rounded-xl border border-pace-line bg-pace-white">
                    <div className="aspect-square w-full">
                      <RouteMap line={r.line} label={`${r.title} on the map`} />
                    </div>
                    <div className="flex flex-1 flex-col border-t border-pace-line p-3 text-sm">
                      <strong className="break-words">{r.title}</strong>
                      <span className="text-xs text-pace-muted">{kmAndMiles(r.km * 1000)}</span>
                      {r.galleryId ? (
                        <>
                          <span className="mt-1 text-xs font-semibold text-pace-blue">In the Gallery</span>
                          <a href={`/gallery#${r.galleryId}`} className="mt-auto inline-flex min-h-11 items-center font-semibold text-pace-blue">
                            Run this one →
                          </a>
                        </>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <p className="mt-3 text-[10px] tracking-wide text-pace-muted">Map imagery © OpenStreetMap contributors · © CARTO · © Esri</p>
          <div className="mt-12 flex flex-col items-center gap-4 border-t border-pace-line pt-8 text-center">
            <p className="text-sm text-pace-muted">Your turn?</p>
            <Link href="/gallery" className="pace-btn-primary px-8">
              Pick a route
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
