import { alongMeters, turnCues, type LatLng } from "./turnCues";

/**
 * Where the runner is along the route, and what to say there.
 *
 * Our routes cross themselves and double back, so "the nearest street" is not
 * enough: each fix is only looked for a little way on from the last one, as
 * far as a runner could have got in the time since.
 */
export type Fix = { lat: number; lng: number; accuracy: number; /** ms */ at: number };
export type SayKind = "soon" | "now" | "finish" | "off" | "back";
export type Say = { kind: SayKind; text: string; /** which turn, for soon and now */ cue?: number };
export type GuideTurn = { atM: number; text: string; street: string | null };
export type Guide = { line: LatLng[]; along: number[]; total: number; turns: GuideTurn[] };
export type GuideState = {
  atM: number;
  lastAt: number | null;
  soon: number[];
  now: number[];
  strays: number;
  off: boolean;
  done: boolean;
};

const SOON_M = 65;
const NOW_M = 20;
const FINISH_M = 15;
const OFF_M = 45;
/** a fix vaguer than this says nothing about which street it is */
const VAGUE_M = 60;
const FASTEST_MPS = 6.5;

export function makeGuide(line: LatLng[], streets: (string | null)[]): Guide {
  const along = alongMeters(line);
  // the turns measure a straightened line, a little shorter than this one: go by the point they are at
  let from = 0;
  const turns = turnCues(line).map((c, k) => {
    const i = line.findIndex((p, j) => j >= from && p[0] === c.lat && p[1] === c.lng);
    if (i >= 0) from = i;
    return { atM: along[from], text: c.text, street: streets[k] ?? null };
  });
  return { line, along, total: along[along.length - 1] ?? 0, turns };
}

export const startState = (): GuideState => ({ atM: 0, lastAt: null, soon: [], now: [], strays: 0, off: false, done: false });

/** the closest place on the line between two distances along it */
function closest(g: Guide, p: Fix, lo: number, hi: number, near: number): { m: number; off: number } | null {
  const kx = 111320 * Math.cos((p.lat * Math.PI) / 180);
  let best: { m: number; off: number; cost: number } | null = null;
  for (let i = 0; i < g.line.length - 1; i++) {
    if (g.along[i + 1] < lo || g.along[i] > hi) continue;
    const len = g.along[i + 1] - g.along[i];
    if (len <= 0) continue;
    const ax = (g.line[i][1] - p.lng) * kx;
    const ay = (g.line[i][0] - p.lat) * 110540;
    const dx = (g.line[i + 1][1] - g.line[i][1]) * kx;
    const dy = (g.line[i + 1][0] - g.line[i][0]) * 110540;
    let t = -(ax * dx + ay * dy) / (dx * dx + dy * dy);
    t = Math.max((lo - g.along[i]) / len, Math.min((hi - g.along[i]) / len, t));
    t = Math.max(0, Math.min(1, t));
    const off = Math.hypot(ax + t * dx, ay + t * dy);
    const m = g.along[i] + t * len;
    // on a street run out and back both ways fit: the one nearer to where they were wins
    const cost = off + Math.abs(m - near) * 0.05;
    if (!best || cost < best.cost) best = { m, off, cost };
  }
  return best;
}

export const feetText = (m: number) => `${Math.max(50, Math.round((m * 3.28084) / 50) * 50)} feet`;
const sayStreet = (t: GuideTurn) => (t.street ? ` onto ${t.street}` : "");

export function step(g: Guide, s: GuideState, fix: Fix): { state: GuideState; say: Say[] } {
  if (s.done || !(fix.accuracy <= VAGUE_M)) return { state: s, say: [] };
  const secs = s.lastAt === null ? 0 : Math.max(0, (fix.at - s.lastAt) / 1000);
  const reach = 40 + Math.min(secs, 1800) * FASTEST_MPS;
  const hit = closest(g, fix, Math.max(0, s.atM - 30), Math.min(g.total, s.atM + reach), s.atM);
  const say: Say[] = [];

  if (!hit || hit.off > OFF_M) {
    // lastAt stays, so the search widens until they are found again
    const strays = s.strays + 1;
    const first = s.lastAt ?? fix.at;
    if (strays === 4 && !s.off) {
      say.push({ kind: "off", text: "You are off the route." });
      return { state: { ...s, lastAt: first, strays, off: true }, say };
    }
    return { state: { ...s, lastAt: first, strays }, say };
  }

  const n: GuideState = { ...s, atM: Math.max(s.atM, hit.m), lastAt: fix.at, strays: 0, off: false, soon: [...s.soon], now: [...s.now] };
  if (s.off) say.push({ kind: "back", text: "Back on the route." });

  if (g.total - n.atM <= FINISH_M && g.turns.every((t) => t.atM <= n.atM + FINISH_M)) {
    n.done = true;
    say.push({ kind: "finish", text: "You are done. Stop here." });
    return { state: n, say };
  }

  const k = g.turns.findIndex((t) => t.atM > n.atM);
  if (k >= 0) {
    const t = g.turns[k];
    const left = t.atM - n.atM;
    if (left <= NOW_M && !n.now.includes(k)) {
      n.now.push(k);
      const next = g.turns[k + 1];
      // two turns close together leave no time for a warning of their own
      const then = next && next.atM - t.atM < 45 ? `, then ${next.text.toLowerCase()}${sayStreet(next)}` : "";
      if (then) n.soon.push(k + 1);
      say.push({ kind: "now", cue: k, text: `${t.text} now${sayStreet(t)}${then}.` });
    } else if (left > NOW_M && left <= SOON_M && !n.soon.includes(k)) {
      n.soon.push(k);
      say.push({ kind: "soon", cue: k, text: `In ${feetText(left)}, ${t.text.toLowerCase()}${sayStreet(t)}.` });
    }
  }
  return { state: n, say };
}

/** "north", "south west": the way the first stretch goes */
export function headingWord(line: LatLng[]): string {
  const along = alongMeters(line);
  const j = Math.max(1, along.findIndex((m) => m >= 40));
  const kx = Math.cos((line[0][0] * Math.PI) / 180);
  const deg = (Math.atan2((line[j][1] - line[0][1]) * kx, line[j][0] - line[0][0]) * 180) / Math.PI;
  return ["north", "north east", "east", "south east", "south", "south west", "west", "north west"][Math.round((deg + 360) / 45) % 8];
}
