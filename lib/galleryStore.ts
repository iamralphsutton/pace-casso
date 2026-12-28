import crypto from "node:crypto";
import type { Kv } from "./kv";
import type { LatLng } from "./turnCues";

/**
 * Runners' routes in the Gallery (Ralph, Dec 28). Anyone with a profile can
 * send one in; nothing shows until Ralph says yes on /approve. The route is
 * copied when it is sent, so what is in the Gallery is what he looked at, also
 * when its maker changes their own copy later.
 */
export type GalleryEntry = {
  id: string;
  userId: string;
  /** the maker's own copy, "own-..." */
  routeId: string;
  title: string;
  km: number;
  status: "waiting" | "yes" | "no";
  sent: number;
  decided?: number;
  /** what was sent, to tell a changed route from one he already said no to */
  print: string;
};
type Sent = { id: string; title: string; km: number; points: LatLng[] };

const TABLE = "gallery:sent";
const pointsKey = (id: string) => `gallery:points:${id}`;
/** so one person cannot bury the list */
export const MAX_WAITING = 5;

const hash = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
const idOf = (userId: string, routeId: string) => `art-${hash(`${userId}:${routeId}`).slice(0, 16)}`;
export const routePrint = (r: Pick<Sent, "title" | "points">) => hash(JSON.stringify([r.title, r.points])).slice(0, 16);

export const listEntries = async (kv: Kv): Promise<GalleryEntry[]> =>
  Object.values(await kv.hall(TABLE))
    .map((e) => JSON.parse(e) as GalleryEntry)
    .sort((a, b) => (b.decided ?? b.sent) - (a.decided ?? a.sent));
export const entriesOf = async (kv: Kv, userId: string) => (await listEntries(kv)).filter((e) => e.userId === userId);
export async function entryPoints(kv: Kv, id: string): Promise<LatLng[] | null> {
  const raw = await kv.get(pointsKey(id));
  return raw ? (JSON.parse(raw) as LatLng[]) : null;
}
/** one that Ralph said yes to */
export async function approvedEntry(kv: Kv, id: string): Promise<GalleryEntry | null> {
  if (!/^art-[0-9a-f]{16}$/.test(id)) return null;
  return (await listEntries(kv)).find((e) => e.id === id && e.status === "yes") ?? null;
}

export async function sendToGallery(kv: Kv, userId: string, route: Sent, now = Date.now()): Promise<"sent" | "already" | "no" | "full"> {
  const mine = await entriesOf(kv, userId);
  const id = idOf(userId, route.id);
  const print = routePrint(route);
  const before = mine.find((e) => e.id === id);
  if (before && before.status !== "no") return "already";
  if (before?.print === print) return "no";
  if (mine.filter((e) => e.status === "waiting").length >= MAX_WAITING) return "full";
  await kv.set(pointsKey(id), JSON.stringify(route.points));
  const entry: GalleryEntry = { id, userId, routeId: route.id, title: route.title, km: route.km, status: "waiting", sent: now, print };
  await kv.hset(TABLE, id, JSON.stringify(entry));
  return "sent";
}

async function remove(kv: Kv, id: string) {
  await kv.hdel(TABLE, id);
  await kv.del(pointsKey(id));
}
export const takeBack = (kv: Kv, userId: string, routeId: string) => remove(kv, idOf(userId, routeId));
/** a deleted profile takes its routes along */
export async function removeAllOf(kv: Kv, userId: string): Promise<void> {
  for (const e of await entriesOf(kv, userId)) await remove(kv, e.id);
}

/** Ralph's answer; `sent` says which version he was looking at, so a route swapped in the meantime is not let in */
export async function decide(kv: Kv, id: string, sent: number, yes: boolean, now = Date.now()): Promise<boolean> {
  const raw = (await kv.hall(TABLE))[id];
  const entry = raw ? (JSON.parse(raw) as GalleryEntry) : null;
  if (!entry || entry.sent !== sent) return false;
  await kv.hset(TABLE, id, JSON.stringify({ ...entry, status: yes ? "yes" : "no", decided: now }));
  return true;
}

/** the one profile that may approve: Ralph's, tied to it once with his key ({ do: "mine" } in app/api/gallery) */
const OWNER = "gallery:owner";
export const setOwner = (kv: Kv, userId: string) => kv.set(OWNER, userId);
export const isOwnerProfile = async (kv: Kv, userId: string) => (await kv.get(OWNER)) === userId;

/** the key in Ralph's private /approve link: made from the secret his drawing helper already uses, so there is nothing new to set up */
export function ownerKey(): string | null {
  const secret = process.env.DRAW_WORKER_SECRET?.trim();
  return secret ? crypto.createHmac("sha256", secret).update("gallery-owner").digest("hex") : null;
}
export function isOwner(req: Request): boolean {
  const key = ownerKey();
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  return Boolean(key) && got.length === key!.length && crypto.timingSafeEqual(Buffer.from(hash(got)), Buffer.from(hash(key!)));
}
