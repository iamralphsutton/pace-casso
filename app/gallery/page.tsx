import Link from "next/link";
import MarketingNav from "../../components/MarketingNav";
import SiteFooter from "../../components/SiteFooter";
import GalleryBrowser, { type GalleryRun } from "../../components/GalleryBrowser";
import { CLASSIC_RUNS } from "../../lib/allRuns";
import type { CuratedRun } from "../../lib/curatedManhattanRuns";
import { DRAW_GALLERY_RUNS } from "../../lib/drawGallery";
import { kv } from "../../lib/kv";
import { runnersGallery } from "../../lib/profiles";
import { GALLERY, likesOf } from "../../lib/social";
import { getViewer } from "../../lib/viewer";

/** always read fresh: a route Ralph approves or takes out shows or goes at once */
export const dynamic = "force-dynamic";

/** the classics, from before we kept dates */
const OLDEST = Date.parse("2026-08-10");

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
  const runs: GalleryRun[] = [...DRAW_GALLERY_RUNS.filter((run) => !run.brand), ...runners, ...CLASSIC_RUNS].filter((run) => !run.retired).map((run) => ({
    ...run,
    added: run.added ?? OLDEST,
    likes: likes?.get(run.id)?.length ?? 0,
    liked: viewer?.liked.has(`${GALLERY}:${run.id}`) ?? false,
    own: Boolean(viewer?.slug && run.by?.slug === viewer.slug),
  }));
  return (
    <>
      <MarketingNav />
      <main className="min-h-[70dvh] bg-pace-warm px-[clamp(1rem,4vw,2.5rem)] py-10 font-dm text-pace-ink">
        <div className="mx-auto max-w-5xl">
          <h1 className="font-pace-heading text-3xl uppercase tracking-wide text-pace-blue sm:text-4xl">
            Gallery
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-pace-muted">
            Real routes on real streets. Pick one and go.
          </p>
          <GalleryBrowser runs={runs} signedIn={Boolean(viewer)} home={viewer?.home ?? null} homeCity={viewer?.city ?? null}>
            <p className="mt-5 max-w-2xl rounded border-l-2 border-pace-yellow bg-pace-white px-3 py-2 text-sm">
              Want something for your miles?{" "}
              <Link href="/rewards" className="font-semibold text-pace-blue underline underline-offset-2">
                Run a logo, get a reward
              </Link>
            </p>
          </GalleryBrowser>

          <p id="runners" className="mt-10 scroll-mt-28 text-sm text-pace-muted">
            Made one yourself?{" "}
            <Link href="/profile#my-routes" className="font-semibold text-pace-blue underline underline-offset-2">
              Submit yours
            </Link>
          </p>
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
