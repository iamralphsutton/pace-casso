import { getRun } from "./allRuns";
import { cityAt, type CityId } from "./cities";
import type { CuratedRun } from "./curatedManhattanRuns";
import { demoRunner } from "./demoRunners";
import { approvedEntry } from "./galleryStore";
import type { Kv } from "./kv";
import { note, unnote, type Notice } from "./notices";
import { CARD_POINTS, getUser, pageOwner, publicProfile, thin, withSocial, type PublicProfile, type PublicRun, type User } from "./profiles";
import { followsOf, GALLERY, setFollow, setLike } from "./social";

/** `made`: a new route in the Gallery instead of a run. No slug: its maker has no public page */
export type FeedItem = { slug?: string; name: string; photo: string | null; run: PublicRun; made?: boolean };

/** a public page, a real one or one of the made-up ones (lib/demoRunners.ts) */
export async function anyProfile(kv: Kv | null, slug: string): Promise<PublicProfile | null> {
  const demo = demoRunner(slug);
  if (demo) return kv ? withSocial(kv, demo) : demo;
  return kv ? publicProfile(kv, slug) : null;
}

/** who ran what, newest first */
export const feedOf = (people: PublicProfile[], max: number): FeedItem[] =>
  people
    .flatMap(({ slug, name, photo, runs }) => runs.map((run) => ({ slug, name, photo, run })))
    .sort((a, b) => b.run.at - a.run.at)
    .slice(0, max);

/** the runners' newest routes in the Gallery (Ralph, Dec 29: "users can see all the new PCRs in a feed") */
export const madeFeed = (routes: CuratedRun[], likes: Map<string, string[]> | null, people: PublicProfile[]): FeedItem[] =>
  routes.map((r) => ({
    slug: r.by?.slug,
    name: r.by?.name ?? "A runner",
    photo: people.find((p) => p.slug === r.by?.slug)?.photo ?? null,
    run: { id: r.id, routeId: r.id, title: r.title, at: r.added ?? 0, runM: r.distanceKm * 1000, line: thin(r.coords, CARD_POINTS), likes: likes?.get(r.id)?.length ?? 0 },
    made: true,
  }));
export const newestFirst = (items: FeedItem[], max: number) => [...items].sort((a, b) => b.run.at - a.run.at).slice(0, max);
/** the city a run was in, by where its route starts */
export function cityOf(run: Pick<PublicRun, "routeId" | "line">): CityId | null {
  const start = run.line?.[0] ?? getRun(run.routeId)?.coords[0];
  return start ? cityAt(start) : null;
}

/** only the people this person follows; someone who went private is simply not in it */
export async function followingFeed(kv: Kv, userId: string, max = 30): Promise<FeedItem[]> {
  const people = await Promise.all([...(await followsOf(kv, userId))].map((slug) => anyProfile(kv, slug)));
  return feedOf(people.filter((p) => p !== null), max);
}

/** says why not, or null when it is done. Taking a like back always works, also when the thing is gone */
export async function like(kv: Kv, user: User, owner: string, item: string, on: boolean): Promise<string | null> {
  /** who hears about it, and what it was */
  let to: User | null = null;
  const about: Notice = { kind: owner === GALLERY ? "liked-route" : "liked", item, what: "", who: user.id };
  if (on) {
    if (owner === GALLERY) {
      const entry = await approvedEntry(kv, item);
      if (entry?.userId === user.id) return "That one's yours. Let the others like it.";
      if (!entry && !getRun(item)) return "That route is gone.";
      if (entry) {
        about.what = entry.title;
        to = await getUser(kv, entry.userId);
      }
    } else {
      if (owner === user.slug) return "That one's yours. Let the others like it.";
      const run = (await anyProfile(kv, owner))?.runs.find((r) => r.id === item);
      if (!run) return "That run is gone.";
      about.what = run.title;
      to = await pageOwner(kv, owner);
    }
  }
  await setLike(kv, user.id, owner, item, on);
  if (on) await note(kv, to, about);
  else {
    const theirs = owner === GALLERY ? (await approvedEntry(kv, item))?.userId : (await pageOwner(kv, owner))?.id;
    if (theirs) await unnote(kv, theirs, about);
  }
  return null;
}
export async function follow(kv: Kv, user: User, slug: string, on: boolean): Promise<string | null> {
  if (on && slug === user.slug) return "That's you.";
  if (on && !(await anyProfile(kv, slug))) return "That page is gone.";
  return (await setFollow(kv, user.id, slug, on)) === "full" ? "You follow 50 people already. Unfollow someone first." : null;
}
