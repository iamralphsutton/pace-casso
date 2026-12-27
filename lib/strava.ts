import crypto from "node:crypto";
import type { Kv } from "./kv";
import type { RunPoint } from "./runCheck";

/**
 * Connect Strava (Ralph, Dec 27): on a phone the Strava app opens on every
 * strava.com link, so nobody can export a GPX there. Instead the runner says
 * yes once on Strava, picks a run from a list here, and we read that one run.
 *
 * Off until STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET are set. A new Strava app
 * only lets its owner in, so until STRAVA_OPEN=1 the button shows just at
 * /rewards?strava=try.
 *
 * Their rules (June 2026) decide what we keep: a run is shown only to the
 * person who ran it, nothing of it stays, and none of it may go to an AI. So
 * the connection is kept for an hour at most, locked with a key that only the
 * runner's browser has, and a Strava run is not copied to a profile. What
 * stays is what every reward leaves: the scrambled fingerprints (lib/rewards.ts).
 */
const SITE = "https://www.strava.com";
/** moves to https://api-v3.strava.com; that address starts working Jan 4 2027 (their changelog) */
const API = `${SITE}/api/v3`;
const SCOPE = "activity:read";
export const STRAVA_COOKIE = "pc_strava";
export const STRAVA_SECONDS = 3600;
const STATE_SECONDS = 900;
const LIST = 30;
/** what counts as a run; a walk round the logo is fine too, the check only minds the streets and the pace */
const ON_FOOT = new Set(["Run", "TrailRun", "Walk", "Hike"]);

const keys = () => {
  const id = process.env.STRAVA_CLIENT_ID?.trim();
  const secret = process.env.STRAVA_CLIENT_SECRET?.trim();
  return id && secret ? { id, secret } : null;
};
export const stravaOn = () => keys() !== null;
export const stravaOpen = () => stravaOn() && process.env.STRAVA_OPEN?.trim() === "1";

const hash = (s: string) => crypto.createHash("sha256").update(s);
const sessionKey = (t: string) => `strava:session:${hash(`name|${t}`).digest("hex")}`;
const lockKey = (t: string) => hash(`lock|${t}`).digest();

function lock(text: string, t: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", lockKey(t), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
function unlock(sealed: string, t: string): string {
  const b = Buffer.from(sealed, "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", lockKey(t), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}

const call = (url: string, init: RequestInit = {}) => fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(15_000) });

/** Strava said no: "gone" = connect again, "busy" = their limit, "down" = anything else */
export class StravaError extends Error {
  constructor(readonly why: "gone" | "busy" | "down") {
    super(`strava: ${why}`);
  }
}
async function read<T>(path: string, access: string): Promise<T> {
  const res = await call(`${API}${path}`, { headers: { Authorization: `Bearer ${access}` } }).catch(() => null);
  if (!res) throw new StravaError("down");
  if (res.status === 401 || res.status === 403) throw new StravaError("gone");
  if (res.status === 429) throw new StravaError("busy");
  if (!res.ok) throw new StravaError("down");
  return (await res.json()) as T;
}

/**
 * Where to send the runner. `phone`: the address that opens the Strava app.
 * The state works once. It is not tied to a cookie, because the app may come
 * back in another browser than the one that left; the worst a borrowed one can
 * do is show somebody a run that is not theirs for an hour.
 */
export async function connectUrl(kv: Kv, origin: string, phone: boolean): Promise<string> {
  const state = crypto.randomBytes(24).toString("base64url");
  await kv.set(`strava:state:${state}`, "1", STATE_SECONDS);
  const q = new URLSearchParams({
    client_id: keys()!.id,
    redirect_uri: `${origin}/api/strava/callback`,
    response_type: "code",
    approval_prompt: "auto",
    scope: SCOPE,
    state,
  });
  return `${SITE}/oauth/${phone ? "mobile/" : ""}authorize?${q}`;
}

export type Arrived = { ok: true; token: string } | { ok: false; why: "no" | "scope" | "error" };

/** the runner is back from Strava */
export async function arrive(kv: Kv, q: URLSearchParams): Promise<Arrived> {
  const state = q.get("state") ?? "";
  if (!/^[\w-]{32}$/.test(state) || (await kv.take(`strava:state:${state}`)) === null) return { ok: false, why: "error" };
  if (q.get("error")) return { ok: false, why: "no" };
  const code = q.get("code");
  const k = keys();
  if (!code || !k) return { ok: false, why: "error" };
  const res = await call(`${SITE}/oauth/token`, {
    method: "POST",
    body: new URLSearchParams({ client_id: k.id, client_secret: k.secret, code, grant_type: "authorization_code" }),
  }).catch(() => null);
  const got = res?.ok ? ((await res.json().catch(() => null)) as { access_token?: string; scope?: string } | null) : null;
  if (!got?.access_token) {
    // never the reply itself: it can hold keys
    console.error("strava sign-in failed", res?.status ?? "no answer");
    return { ok: false, why: "error" };
  }
  // people can untick what we ask for
  const scope = got.scope ?? q.get("scope") ?? "";
  if (!scope.split(/[ ,]+/).some((s) => s === "activity:read" || s === "activity:read_all")) {
    await revoke(got.access_token);
    return { ok: false, why: "scope" };
  }
  const token = crypto.randomBytes(32).toString("base64url");
  await kv.set(sessionKey(token), lock(got.access_token, token), STRAVA_SECONDS);
  return { ok: true, token };
}

export async function stravaAccess(kv: Kv, token: string | null): Promise<string | null> {
  const sealed = token ? await kv.get(sessionKey(token)) : null;
  try {
    return sealed ? unlock(sealed, token!) : null;
  } catch {
    return null;
  }
}

/** takes our name off their Strava account; best effort, the key dies by itself within 6 hours */
async function revoke(access: string): Promise<void> {
  const k = keys();
  if (!k) return;
  const res = await call(`${SITE}/oauth/revoke`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${k.id}:${k.secret}`).toString("base64")}` },
    body: new URLSearchParams({ token: access }),
  }).catch(() => null);
  if (!res?.ok) console.error("strava disconnect failed", res?.status ?? "no answer");
}
export async function disconnect(kv: Kv, token: string): Promise<void> {
  const access = await stravaAccess(kv, token);
  await kv.del(sessionKey(token));
  if (access) await revoke(access);
}

type Activity = { id: number; id_str?: string; name?: string; start_date?: string; distance?: number; sport_type?: string; type?: string; manual?: boolean; trainer?: boolean; flagged?: boolean };
export type StravaRun = { id: string; name: string; at: number; meters: number };

/** their latest runs, newest first; typed-in and treadmill ones have no streets to check */
export async function recentRuns(access: string): Promise<StravaRun[]> {
  const all = await read<Activity[]>(`/athlete/activities?per_page=${LIST}`, access);
  return (Array.isArray(all) ? all : [])
    .filter((a) => ON_FOOT.has(a.sport_type ?? a.type ?? "") && !a.manual && !a.trainer && !a.flagged)
    .map((a) => ({ id: a.id_str ?? String(a.id), name: (a.name ?? "Run").slice(0, 80), at: Date.parse(a.start_date ?? ""), meters: a.distance ?? 0 }))
    .filter((r) => /^\d{1,20}$/.test(r.id) && Number.isFinite(r.at));
}

type Stream = { type?: string; data?: unknown[] };

/** the recorded points of one of their own runs; null when it is not on their list or has no map */
export async function runPoints(access: string, id: string): Promise<RunPoint[] | null> {
  // from their own list, so nobody can hand in someone else's public run
  const run = (await recentRuns(access)).find((r) => r.id === id);
  if (!run) return null;
  const got = await read<Stream[] | Record<string, Stream>>(`/activities/${id}/streams?keys=latlng,time&key_by_type=true`, access);
  const of = (type: string) => (Array.isArray(got) ? got.find((s) => s.type === type) : got?.[type])?.data;
  const place = of("latlng");
  const time = of("time");
  if (!place || !time || place.length !== time.length || place.length < 2) return null;
  const out: RunPoint[] = [];
  for (let i = 0; i < place.length; i++) {
    const [lat, lng] = Array.isArray(place[i]) ? (place[i] as unknown[]) : [];
    const s = time[i];
    if (typeof lat !== "number" || typeof lng !== "number" || typeof s !== "number") continue;
    out.push({ lat, lng, t: run.at + s * 1000 });
  }
  return out.length > 1 ? out : null;
}
