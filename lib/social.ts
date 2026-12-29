import crypto from "node:crypto";
import type { Kv } from "./kv";

/**
 * Likes and follows (Ralph, Dec 28: "other users liking other runs, and an
 * activity feed of the people you follow, like Strava", and likes on Gallery
 * routes). Only signed-in people can do either. Storage only: lib/feed.ts
 * checks that the thing being liked is really there to be seen.
 *
 * A like belongs to an owner and an item: a public page's address and one run
 * on it, or GALLERY and a route's id. Each is written down twice, under what
 * was liked and under who liked it, so a deleted profile takes its likes along.
 */
export { GALLERY } from "./galleryBrowse";
export const MAX_FOLLOWS = 50;

const likesKey = (owner: string) => `social:likes:${owner}`;
const likedKey = (userId: string) => `social:liked:${userId}`;
const followsKey = (userId: string) => `social:follows:${userId}`;
const followersKey = (slug: string) => `social:followers:${slug}`;

/** names a run in public without giving away the profile's id or the run's fingerprint */
export const runId = (owner: string, key: string) => crypto.createHash("sha256").update(`${owner}:${key}`).digest("hex").slice(0, 16);

export async function setLike(kv: Kv, userId: string, owner: string, item: string, on: boolean): Promise<void> {
  if (on) {
    // liked already: it keeps its day
    if ((await kv.hall(likedKey(userId)))[`${owner}:${item}`]) return;
    await kv.hset(likesKey(owner), `${item}:${userId}`, String(Date.now()));
    await kv.hset(likedKey(userId), `${owner}:${item}`, "1");
  } else {
    await kv.hdel(likesKey(owner), `${item}:${userId}`);
    await kv.hdel(likedKey(userId), `${owner}:${item}`);
  }
}
/** item -> who liked it, first one first */
export async function likesOf(kv: Kv, owner: string): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  for (const [field] of Object.entries(await kv.hall(likesKey(owner))).sort((a, b) => Number(a[1]) - Number(b[1]))) {
    const [item, userId] = field.split(":");
    out.set(item, [...(out.get(item) ?? []), userId]);
  }
  return out;
}
/** each like with when it was given, for the PCR of the month */
export const likesWithTimes = async (kv: Kv, owner: string) => Object.entries(await kv.hall(likesKey(owner))).map(([field, at]) => ({ item: field.split(":")[0], at: Number(at) }));
/** "owner:item" for everything this person likes */
export const likedBy = async (kv: Kv, userId: string) => new Set(Object.keys(await kv.hall(likedKey(userId))));

export async function setFollow(kv: Kv, userId: string, slug: string, on: boolean): Promise<"ok" | "full"> {
  if (on) {
    const mine = await kv.hall(followsKey(userId));
    if (!mine[slug] && Object.keys(mine).length >= MAX_FOLLOWS) return "full";
    await kv.hset(followsKey(userId), slug, String(Date.now()));
    await kv.hset(followersKey(slug), userId, "1");
  } else {
    await kv.hdel(followsKey(userId), slug);
    await kv.hdel(followersKey(slug), userId);
  }
  return "ok";
}
export const followsOf = async (kv: Kv, userId: string) => new Set(Object.keys(await kv.hall(followsKey(userId))));
export const followerCount = async (kv: Kv, slug: string) => Object.keys(await kv.hall(followersKey(slug))).length;

/** a deleted profile: what they liked and followed, and what others gave them */
export async function removeSocial(kv: Kv, userId: string, slug?: string): Promise<void> {
  for (const liked of await likedBy(kv, userId)) {
    const [owner, item] = liked.split(":");
    await kv.hdel(likesKey(owner), `${item}:${userId}`);
  }
  for (const s of await followsOf(kv, userId)) await kv.hdel(followersKey(s), userId);
  if (slug) {
    for (const [item, who] of await likesOf(kv, slug)) for (const id of who) await kv.hdel(likedKey(id), `${slug}:${item}`);
    for (const id of Object.keys(await kv.hall(followersKey(slug)))) await kv.hdel(followsKey(id), slug);
    await kv.del(likesKey(slug));
    await kv.del(followersKey(slug));
  }
  await kv.del(likedKey(userId));
  await kv.del(followsKey(userId));
}
