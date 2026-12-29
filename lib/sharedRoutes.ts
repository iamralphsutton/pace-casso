import crypto from "node:crypto";
import { cityAt, CITIES } from "./cities";
import { getRun } from "./allRuns";
import { cleanDrawn } from "./keepRoute";
import type { Kv } from "./kv";
import { runnersGallery } from "./profiles";
import { lineLengthMeters } from "./tapRoute";
import type { LatLng } from "./turnCues";

/**
 * "Send to a friend" (Ralph, Dec 29): /run/<id> shows one route. A Gallery
 * route goes by its own id; anyone's own route is kept under r-<hash of its
 * line>, without a name or who made it, and only once they press the button.
 */
const DAYS = 400;
const SHARED = /^r-[0-9a-f]{16}$/;

export type FriendRun = { id: string; title: string | null; city: string | null; km: number; points: LatLng[] };

/** null: not a route */
export async function shareRoute(kv: Kv, points: unknown): Promise<string | null> {
  const line = cleanDrawn(points)?.map(([a, b]) => [Number(a.toFixed(5)), Number(b.toFixed(5))]);
  if (!line) return null;
  const body = JSON.stringify(line);
  const id = `r-${crypto.createHash("sha256").update(body).digest("hex").slice(0, 16)}`;
  await kv.set(`share:${id}`, body, DAYS * 86_400);
  return id;
}

const cityOf = (points: LatLng[]) => {
  const c = cityAt(points[0]);
  return c ? CITIES[c].name : null;
};

export async function friendRun(kv: Kv | null, id: string): Promise<FriendRun | null> {
  if (SHARED.test(id)) {
    const body = await kv?.get(`share:${id}`);
    if (!body) return null;
    const points = JSON.parse(body) as LatLng[];
    return { id, title: null, city: cityOf(points), km: lineLengthMeters(points) / 1000, points };
  }
  const run = getRun(id) ?? (kv && id.startsWith("art-") ? (await runnersGallery(kv, Infinity)).find((r) => r.id === id) : undefined);
  return run ? { id, title: run.title, city: cityOf(run.coords), km: run.distanceKm, points: run.coords } : null;
}
