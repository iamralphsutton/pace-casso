import MarketingNav from "../../components/MarketingNav";
import SiteFooter from "../../components/SiteFooter";
import RunStack from "../../components/RunStack";
import RewardCard, { type RewardCardData } from "../../components/RewardCard";
import Link from "next/link";
import { getRun } from "../../lib/allRuns";
import { DRAW_GALLERY_RUNS } from "../../lib/drawGallery";
import { cardReward, REWARD_CAMPAIGNS } from "../../lib/rewardCampaigns";
import { groupRuns } from "../../lib/runGroups";
import { alongMeters } from "../../lib/turnCues";

const H2 = "scroll-mt-6 font-pace-heading text-2xl uppercase tracking-wide text-pace-blue lg:scroll-mt-48";

/** One page for the whole thing (Ralph, Dec 28): routes for rewards, and submit for reward. It used to be two, Branded and Rewards. */
export default function RewardsPage() {
  const logos = DRAW_GALLERY_RUNS.filter((r) => r.brand);
  const cards: RewardCardData[] = REWARD_CAMPAIGNS.map(({ id, sponsor, reward, routes, live }) => ({
    id,
    sponsor,
    reward,
    live,
    routes: routes.map(({ routeId, place, route }) => ({
      routeId,
      title: getRun(routeId)?.title ?? place,
      place,
      points: route.points,
      routeM: alongMeters(route.points)[route.points.length - 1],
    })),
  }));
  return (
    <>
      <MarketingNav />
      <main className="min-h-[70dvh] bg-pace-warm px-[clamp(1rem,4vw,2.5rem)] py-10 font-dm text-pace-ink">
        <div className="mx-auto max-w-5xl">
          <h1 className="font-pace-heading text-3xl uppercase tracking-wide text-pace-blue sm:text-4xl">Rewards</h1>
          <p className="mt-3 text-base">Run the logo. Send it in. Get the reward.</p>
          <div className="mt-5 grid max-w-md grid-cols-2 gap-3">
            <a href="#routes" className="pace-btn-primary px-2 text-center">
              Routes for rewards
            </a>
            <a href="#submit" className="pace-btn-ghost px-2 text-center">
              Submit for reward
            </a>
          </div>

          <h2 id="routes" className={`${H2} mt-10`}>
            Routes for rewards
          </h2>
          <p className="mt-3 max-w-2xl rounded border-l-2 border-pace-yellow bg-pace-white px-3 py-2 text-sm leading-relaxed">
            <strong>Still testing!</strong>{" "}Gas Digital gives a practice code for now. The other rewards are made up. Those brands aren&apos;t
            involved with PaceCasso, and their logos are theirs.
          </p>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {groupRuns(logos).map((runs) => (
              <RunStack key={runs[0].group ?? runs[0].id} items={runs.map((run) => ({ run, reward: cardReward(run) }))} />
            ))}
          </div>
          <p className="mt-3 text-[10px] tracking-wide text-pace-muted">Map imagery © OpenStreetMap contributors · © Esri</p>
        </div>

        <div className="mx-auto mt-14 max-w-3xl border-t border-pace-line pt-10">
          <h2 id="submit" className={H2}>
            Submit for reward
          </h2>
          <p className="mt-2 text-sm">Ran a logo? Drop your run here.</p>
          {cards.map((c) => (
            <RewardCard key={c.id} card={c} />
          ))}
          <details className="mt-6 rounded-xl border border-pace-line bg-pace-white p-4 text-sm leading-relaxed">
            <summary className="cursor-pointer font-semibold">Where&apos;s my run file?</summary>
            <ul className="ml-4 mt-3 list-disc space-y-2">
              <li>
                <strong>Strava:</strong>{" "}open the run on strava.com (not the app), hit <strong>…</strong>{" "}and pick{" "}
                <strong>Export GPX</strong>.
              </li>
              <li>
                <strong>Garmin:</strong>{" "}open the run on connect.garmin.com, hit the gear and pick <strong>Export to GPX</strong>.
              </li>
              <li>
                <strong>Runkeeper:</strong>{" "}on runkeeper.com, open <strong>Export Data</strong>{" "}and pick the day you ran. Send the GPX file.
              </li>
              <li>
                <strong>Other apps:</strong>{" "}look for Export, then GPX or TCX.
              </li>
            </ul>
          </details>
          <p className="mt-4 text-sm text-pace-muted">
            Ran something else? Add it to{" "}
            <Link href="/profile" className="text-pace-blue underline underline-offset-2">
              your profile
            </Link>
            .
          </p>
          <p className="mt-10 border-t border-pace-line pt-6 text-sm text-pace-muted">
            Want people running your logo?{" "}
            <Link href="/sponsors" className="text-pace-blue underline underline-offset-2">
              Become a sponsor
            </Link>
            .
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
