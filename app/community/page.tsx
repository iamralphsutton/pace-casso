import type { Metadata } from "next";
import Link from "next/link";
import MarketingNav from "../../components/MarketingNav";
import SiteFooter from "../../components/SiteFooter";
import Feed from "../../components/Feed";
import MoreList from "../../components/MoreList";
import { FollowButton } from "../../components/SocialButtons";
import { BadgeSeal, First50Seal, MonthSeal } from "../../components/Badges";
import { Avatar, RoutePicture } from "../../components/PcrCard";
import { DEMO_RUNNERS } from "../../lib/demoRunners";
import { topBadges } from "../../lib/badges";
import { runLink } from "../../lib/allRuns";
import { CITIES, CITY_IDS, cleanCity } from "../../lib/cities";
import { cityOf, feedOf, followingFeed, madeFeed, newestFirst } from "../../lib/feed";
import { cityPicks, galleryRuns } from "../../lib/galleryPicks";
import { LIKES_TO_WIN, monthName, openMonth } from "../../lib/monthName";
import { latestWinner } from "../../lib/pcrMonth";
import { GALLERY, likesOf } from "../../lib/social";
import { getViewer } from "../../lib/viewer";
import { kv } from "../../lib/kv";
import { communityProfiles, runnersGallery, withSocial, type PublicProfile } from "../../lib/profiles";
import { formatDistance } from "../../lib/distance";
import { kmAndMiles } from "../../lib/runMessages";

export const metadata: Metadata = {
  title: "Community",
  description: "Runners and the logos and pictures they ran through real streets.",
};

/** always read fresh: someone who makes their page private must be gone at once */
export const dynamic = "force-dynamic";

/**
 * Community: the PCR galleries people chose to make public (Ralph, Dec 25:
 * "people can run and save their own PCR galleries and then decide if they
 * want them public"). Nothing is sent in by email any more.
 */
export default async function CommunityPage({ searchParams }: { searchParams: Promise<{ feed?: string }> }) {
  // "following", "city" (which one?), or one of our cities
  const which = (await searchParams).feed;
  const following = which === "following";
  const store = kv();
  const real: PublicProfile[] = store
    ? await communityProfiles(store).catch((e) => {
        console.error("community not read", e);
        return [];
      })
    : [];
  const failed = (e: unknown) => {
    console.error("likes or feed not read", e);
    return null;
  };
  const [viewer, made, routes, likes, winner] = await Promise.all([
    getViewer(store),
    store ? Promise.all(DEMO_RUNNERS.map((p) => withSocial(store, p))).catch(failed) : null,
    store ? runnersGallery(store).catch(failed) : null,
    store ? likesOf(store, GALLERY).catch(failed) : null,
    store ? latestWinner(store).catch(failed) : null,
  ]);
  const city = cleanCity(which);
  const inCity = city !== null || which === "city";
  const people = [...real, ...(made ?? DEMO_RUNNERS)];
  // runs and new Gallery routes together
  const news = madeFeed(routes ?? [], likes, people);
  const all = [...feedOf(people, Infinity), ...news];
  const feed = following
    ? store && viewer
      ? newestFirst([...((await followingFeed(store, viewer.userId).catch(failed)) ?? []), ...news.filter((n) => n.slug && viewer.follows.has(n.slug))], 30)
      : []
    : inCity
      ? newestFirst(all.filter((f) => city && cityOf(f.run) === city), 8)
      : newestFirst(all, 8);
  const picks = city ? cityPicks(galleryRuns(routes ?? [], likes), city) : null;
  // their own city, or the one they are looking at
  const mine = city ?? viewer?.city ?? null;
  const month = openMonth(new Date().getTime());
  const tab = (on: boolean) => `pace-tap rounded border px-4 font-bebas text-sm tracking-[0.1em] ${on ? "border-pace-blue bg-pace-blue text-white" : "border-pace-line bg-pace-white hover:border-pace-blue"}`;
  return (
    <>
      <MarketingNav />
      <main className="min-h-[70dvh] bg-pace-warm px-[clamp(1rem,4vw,2.5rem)] py-6 font-dm sm:py-10 text-pace-ink">
        <div className="mx-auto max-w-3xl">
          <h1 className="font-pace-heading text-3xl uppercase tracking-wide text-pace-blue sm:text-4xl">Community</h1>
          <p className="mt-1 max-w-2xl text-base text-pace-muted">
            Who ran what. A PCR is a PaceCasso route someone really ran.
          </p>

          <section aria-label="PCR of the month" className="mt-4 flex items-center gap-3 rounded-xl border border-pace-line bg-pace-white p-3 text-sm">
            <MonthSeal month={winner?.month ?? month} className="h-16" />
            <div className="min-w-0">
              {winner ? (
                <p>
                  <strong>PCR of the month, {monthName(winner.month)}:</strong>{" "}
                  <Link href={`/pcr/${winner.person.slug}`} className="font-semibold text-pace-blue underline underline-offset-2">
                    {winner.person.name}
                  </Link>{" "}
                  ran {winner.run.title}. {winner.likes} likes.
                </p>
              ) : null}
              <p className={winner ? "mt-1 text-pace-muted" : ""}>
                {winner ? null : <strong>PCR of the month. </strong>}
                The most liked run in {monthName(month).split(" ")[0]} wins {winner ? "the next one" : "this badge"}. It takes at least {LIKES_TO_WIN} likes.
              </p>
            </div>
          </section>

          <h2 id="feed" className="mt-5 font-pace-heading text-xl uppercase tracking-wide">What&apos;s new</h2>
          <div className="mt-3 flex gap-2">
            <Link href="/community" scroll={false} aria-current={following || inCity ? undefined : "page"} className={tab(!following && !inCity)}>
              Everyone
            </Link>
            <Link href={`/community?feed=${mine ?? "city"}`} scroll={false} aria-current={inCity ? "page" : undefined} className={tab(inCity)}>
              {mine ? CITIES[mine].tab : "My city"}
            </Link>
            <Link href="/community?feed=following" scroll={false} aria-current={following ? "page" : undefined} className={tab(following)}>
              Following
            </Link>
          </div>
          {inCity ? (
            <p className="mt-2 flex flex-wrap items-center gap-x-4 text-sm">
              {city ? <span className="text-pace-muted">Other cities:</span> : <span className="font-semibold">Which city?</span>}
              {CITY_IDS.filter((c) => c !== city).map((c) => (
                <Link key={c} href={`/community?feed=${c}`} scroll={false} className="pace-tap font-semibold text-pace-blue underline underline-offset-2">
                  {CITIES[c].tab}
                </Link>
              ))}
            </p>
          ) : null}
          {city && picks?.runs.length ? (
            <section className="mt-3">
              <h3 className="font-bebas text-lg tracking-[0.08em]">
                {picks.liked ? "Most liked in" : "New in"} {CITIES[city].short}
              </h3>
              <ul className="mt-2 grid grid-cols-3 gap-2 sm:gap-3">
                {picks.runs.map((r) => (
                  <li key={r.id} className="overflow-hidden rounded-xl border border-pace-line bg-pace-white text-xs">
                    <a href={runLink(r.id) ?? "/gallery"} className="block hover:text-pace-blue">
                      <span className="relative block aspect-square">
                        <RoutePicture run={{ routeId: r.id, line: r.fromDraw && r.by ? r.coords : undefined }} />
                      </span>
                      <span className="block p-2">
                        <strong className="block break-words">{r.title}</strong>
                        <span className="block text-pace-muted">{kmAndMiles(r.distanceKm * 1000)}</span>
                        {r.likes ? (
                          <span className="block text-pace-muted">
                            {r.likes} {r.likes === 1 ? "like" : "likes"}
                          </span>
                        ) : null}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {feed.length ? (
            <Feed items={feed} viewer={viewer} />
          ) : inCity && !city ? null : (
            <p className="mt-4 rounded-xl border border-pace-line bg-pace-white p-4 text-sm">
              {!following ? (
                city ? `Nobody has run ${CITIES[city].short} yet. Go be first!` : "No runs yet. Go be first!"
              ) : !viewer ? (
                <>
                  <a href="/profile#join" className="font-semibold text-pace-blue underline underline-offset-2">
                    Make a free profile
                  </a>{" "}
                  and follow a few runners. Their runs show up here.
                </>
              ) : viewer.follows.size ? (
                "Nothing yet from the people you follow."
              ) : (
                "You don't follow anyone yet. Pick a few below."
              )}
            </p>
          )}

          <h2 className="mt-7 font-pace-heading text-xl uppercase tracking-wide">Runners</h2>
          {people.length ? (
            <MoreList as="ul" first={5} step={10} what="runners" className="mt-3 divide-y divide-pace-line rounded-xl border border-pace-line bg-pace-white">
              {people.map((p) => (
                <li key={p.slug} className="flex items-center gap-3 p-3">
                  <Link href={`/pcr/${p.slug}`} className="flex min-w-0 flex-1 items-center gap-3 hover:text-pace-blue">
                    <Avatar photo={p.photo} name={p.name} className="h-11 w-11 text-lg" />
                    <span className="min-w-0 text-sm">
                      <strong className="block break-words leading-tight">{p.name}</strong>
                      <span className="block text-xs text-pace-muted">
                        {p.runs.length} {p.runs.length === 1 ? "PCR" : "PCRs"} · {formatDistance(p.runs.reduce((s, r) => s + r.runM, 0) / 1000, "mi").replace(/ \(.*/, "")}
                      </span>
                      {p.city ? <span className="block text-xs text-pace-muted">{p.city}</span> : null}
                    </span>
                  </Link>
                  <span className="flex shrink-0 items-center gap-1">
                    {p.first50 ? <First50Seal className="h-10" /> : null}
                    {topBadges(p.runs, p.art).slice(0, 1).map((b) => (
                      <span key={b.name} className="max-sm:hidden">
                        <BadgeSeal badge={b} className="h-10" />
                      </span>
                    ))}
                  </span>
                  {viewer?.slug === p.slug ? null : <FollowButton slug={p.slug} name={p.name} on={viewer?.follows.has(p.slug) ?? false} signedIn={Boolean(viewer)} />}
                </li>
              ))}
            </MoreList>
          ) : (
            <p className="mt-3 rounded-xl border border-pace-line bg-pace-white p-4 text-sm">Nobody here yet. Be the first!</p>
          )}

          <section className="mt-6 rounded-xl border border-pace-line bg-pace-white p-4">
            <h2 className="font-pace-heading text-xl uppercase tracking-wide">Start your own</h2>
            <p className="mt-2 text-sm leading-relaxed">
              Run a route, add it to your profile, and go public when you feel like it.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/profile" className="pace-btn-primary px-6">
                My profile
              </Link>
              <Link href="/gallery" className="pace-btn-ghost px-6">
                Pick a route
              </Link>
            </div>
          </section>

          <p className="mt-4 text-sm text-pace-muted">
            See something that shouldn&apos;t be here? Email{" "}
            <a href="mailto:hello@pacecasso.com" className="text-pace-blue underline underline-offset-2">
              hello@pacecasso.com
            </a>
            .
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
