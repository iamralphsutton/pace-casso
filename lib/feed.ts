import { getRun } from "./allRuns";
import { demoRunner } from "./demoRunners";
import { approvedEntry } from "./galleryStore";
import type { Kv } from "./kv";
import { publicProfile, withSocial, type PublicProfile, type PublicRun, type User } from "./profiles";
import { followsOf, GALLERY, setFollow, setLike } from "./social";

export type FeedItem = { slug: string; name: string; photo: string | null; run: PublicRun };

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

/** only the people this person follows; someone who went private is simply not in it */
export async function followingFeed(kv: Kv, userId: string, max = 30): Promise<FeedItem[]> {
  const people = await Promise.all([...(await followsOf(kv, userId))].map((slug) => anyProfile(kv, slug)));
  return feedOf(people.filter((p) => p !== null), max);
}

/** says why not, or null when it is done. Taking a like back always works, also when the thing is gone */
export async function like(kv: Kv, user: User, owner: string, item: string, on: boolean): Promise<string | null> {
  if (on) {
    if (owner === GALLERY) {
      const entry = await approvedEntry(kv, item);
      if (entry?.userId === user.id) return "That one's yours. Let the others like it.";
      if (!entry && !getRun(item)) return "That route is gone.";
    } else {
      if (owner === user.slug) return "That one's yours. Let the others like it.";
      if (!(await anyProfile(kv, owner))?.runs.some((r) => r.id === item)) return "That run is gone.";
    }
  }
  await setLike(kv, user.id, owner, item, on);
  return null;
}
export async function follow(kv: Kv, user: User, slug: string, on: boolean): Promise<string | null> {
  if (on && slug === user.slug) return "That's you.";
  if (on && !(await anyProfile(kv, slug))) return "That page is gone.";
  return (await setFollow(kv, user.id, slug, on)) === "full" ? "You follow 50 people already. Unfollow someone first." : null;
}
