import Link from "next/link";
import MarketingNav from "../../components/MarketingNav";
import SiteFooter from "../../components/SiteFooter";
import CuratedRunCard from "../../components/CuratedRunCard";
import { CLASSIC_RUNS } from "../../lib/allRuns";
import type { CuratedRun } from "../../lib/curatedManhattanRuns";
import { DRAW_GALLERY_RUNS } from "../../lib/drawGallery";
import { kv } from "../../lib/kv";
import { LikeButton } from "../../components/SocialButtons";
import { RoutePicture } from "../../components/PcrCard";
import { runnersGallery } from "../../lib/profiles";
import { GALLERY, likesOf } from "../../lib/social";
import { getViewer } from "../../lib/viewer";

/** always read fresh: a route Ralph approves or takes out shows or goes at once */
export const dynamic = "force-dynamic";

export default async function GalleryPage() {
  const store = kv();
  const runners: CuratedRun[] = store
    ? await runnersGallery(store).catch((e) => {
        console.error("runners' routes not read", e);
        return [];
      })
    : [];
  const [viewer, likes] = await Promise.all([
    getViewer(store),
    store
      ? likesOf(store, GALLERY).catch((e) => {
          console.error("likes not read", e);
          return null;
        })
      : null,
  ]);
  const count = (run: CuratedRun) => likes?.get(run.id)?.length ?? 0;
  const heart = (run: CuratedRun) => (
    <LikeButton owner={GALLERY} item={run.id} what={run.title} count={count(run)} on={viewer?.liked.has(`${GALLERY}:${run.id}`) ?? false} signedIn={Boolean(viewer)} own={Boolean(viewer?.slug && run.by?.slug === viewer.slug)} />
  );
  const made = DRAW_GALLERY_RUNS.filter((run) => !run.brand);
  const top = [...made, ...runners, ...CLASSIC_RUNS]
    .filter((run) => count(run) > 0)
    .sort((a, b) => count(b) - count(a))
    .slice(0, 3);
  return (
    <>
      <MarketingNav />
      <main className="min-h-[70dvh] bg-pace-warm px-[clamp(1rem,4vw,2.5rem)] py-10 font-dm text-pace-ink">
        <div className="mx-auto max-w-5xl">
          <h1 className="font-pace-heading text-3xl uppercase tracking-wide text-pace-blue sm:text-4xl">
            Gallery
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-pace-muted">
            Real routes on New York streets. Pick one and go.
          </p>
          <p className="mt-4 max-w-2xl rounded border-l-2 border-pace-yellow bg-pace-white px-3 py-2 text-sm">
            Want something for your miles?{" "}
            <Link href="/rewards" className="font-semibold text-pace-blue underline underline-offset-2">
              Run a logo, get a reward
            </Link>
          </p>

          <h2 className="mt-8 font-pace-heading text-xl uppercase tracking-wide text-pace-blue">Most liked</h2>
          {top.length ? (
            <ol className="mt-4 grid grid-cols-3 gap-3 sm:max-w-xl">
              {top.map((run, i) => (
                <li key={run.id} className="overflow-hidden rounded-xl border border-pace-line bg-pace-white">
                  {/* a plain link: the route's own card further down opens on it */}
                  <a href={`/gallery#${run.id}`} className="block hover:text-pace-blue">
                    <span className="relative block aspect-square">
                      <RoutePicture run={{ routeId: run.id, line: run.by ? run.coords : undefined }} />
                    </span>
                    <span className="block border-t border-pace-line p-2 text-xs">
                      <strong className="block break-words">
                        {i + 1}. {run.title}
                      </strong>
                      <span className="text-red-600">♥</span> {count(run)}
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-sm text-pace-muted">No likes yet. Tap a heart and your favorite goes here.</p>
          )}

          <h2 className="mt-10 font-pace-heading text-xl uppercase tracking-wide text-pace-blue">
            Made here
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-pace-muted">
            Every one of these started as a picture.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {made.map((run) => (
              <CuratedRunCard key={run.id} run={run} like={heart(run)} />
            ))}
          </div>

          <h2 id="runners" className="mt-12 scroll-mt-6 font-pace-heading text-xl uppercase tracking-wide text-pace-blue">
            From runners
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-pace-muted">
            {runners.length ? "Made by people like you." : "This spot is open. Be the first!"}{" "}
            <Link href="/profile#my-routes" className="font-semibold text-pace-blue underline underline-offset-2">
              Submit yours
            </Link>
          </p>
          {runners.length ? (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {runners.map((run) => (
                <CuratedRunCard key={run.id} run={run} like={heart(run)} />
              ))}
            </div>
          ) : null}

          <h2 className="mt-12 font-pace-heading text-xl uppercase tracking-wide text-pace-blue">
            Classics
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-pace-muted">
            The ones we keep coming back to.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CLASSIC_RUNS.map((run) => (
              <CuratedRunCard key={run.id} run={run} like={heart(run)} />
            ))}
          </div>

          <p className="mt-3 text-[10px] tracking-wide text-pace-muted">
            Map imagery © OpenStreetMap contributors · © CARTO · © Esri
          </p>

          <div className="mt-12 flex flex-col items-center gap-4 border-t border-pace-line pt-10 text-center">
            <p className="max-w-md text-sm text-pace-muted">
              Got your own idea?
            </p>
            <Link href="/create" className="pace-btn-primary px-8">
              Create
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
