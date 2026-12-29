import type { Kv } from "./kv";
import { FIRST_MONTH, LIKES_TO_WIN, monthOf, nextMonth } from "./monthName";
import { note } from "./notices";
import { pageOwner, publicPages, publicProfile, type PublicProfile, type PublicRun } from "./profiles";
import { likesWithTimes } from "./social";

/**
 * PCR of the month (Ralph, Dec 29: "badges for MOST LIKED PCR OF THE MONTH").
 * One winner over all cities, by the likes given in that month. Decided once,
 * on the first daily round after the month ends, and written down. The made-up
 * runners are not in the database, so they cannot win. A run wins once.
 */
const WINNERS = "social:winners";

/** no slug: nobody got there that month */
export type Winner = { month: string; slug?: string; run?: string; likes?: number };

/** newest first */
export const winners = async (kv: Kv): Promise<Winner[]> =>
  Object.values(await kv.hall(WINNERS))
    .map((w) => JSON.parse(w) as Winner)
    .sort((a, b) => b.month.localeCompare(a.month));
export const winsOf = async (kv: Kv, slug: string): Promise<string[]> => (await winners(kv)).filter((w) => w.slug === slug).map((w) => w.month);

/** writes down the winner of every month that is over and has none yet */
export async function decideMonths(kv: Kv, now = Date.now()): Promise<Winner[]> {
  const before = await winners(kv);
  const done = new Set(before.map((w) => w.month));
  const open: string[] = [];
  for (let m = FIRST_MONTH; m < monthOf(now); m = nextMonth(m)) if (!done.has(m)) open.push(m);
  if (!open.length) return [];
  const won = new Set(before.map((w) => w.run));
  const likes = (await Promise.all((await publicPages(kv)).map(async (slug) => (await likesWithTimes(kv, slug)).map((l) => ({ ...l, slug }))))).flat();
  const out: Winner[] = [];
  for (const month of open) {
    const count = new Map<string, { slug: string; run: string; likes: number; last: number }>();
    for (const l of likes) {
      if (monthOf(l.at) !== month || won.has(l.item)) continue;
      const c = count.get(l.item) ?? { slug: l.slug, run: l.item, likes: 0, last: 0 };
      count.set(l.item, { ...c, likes: c.likes + 1, last: Math.max(c.last, l.at) });
    }
    let winner: Winner = { month };
    // as many likes: whoever got there first
    for (const c of [...count.values()].filter((x) => x.likes >= LIKES_TO_WIN).sort((a, b) => b.likes - a.likes || a.last - b.last)) {
      const run = (await publicProfile(kv, c.slug))?.runs.find((r) => r.id === c.run);
      if (!run) continue; // hidden since
      winner = { month, slug: c.slug, run: c.run, likes: c.likes };
      won.add(c.run);
      await kv.hset(WINNERS, month, JSON.stringify(winner));
      await note(kv, await pageOwner(kv, c.slug), { kind: "won", item: month, what: run.title });
      break;
    }
    if (!winner.slug) await kv.hset(WINNERS, month, JSON.stringify(winner));
    out.push(winner);
  }
  return out;
}

/** the latest winner whose page and run can still be seen */
export async function latestWinner(kv: Kv): Promise<{ month: string; likes: number; person: PublicProfile; run: PublicRun } | null> {
  const w = (await winners(kv)).find((x) => x.slug);
  const person = w?.slug ? await publicProfile(kv, w.slug) : null;
  const run = person?.runs.find((r) => r.id === w!.run);
  return person && run ? { month: w!.month, likes: w!.likes ?? 0, person, run } : null;
}

/** a deleted profile: the month stays decided, without a winner */
export async function removeWins(kv: Kv, slug: string): Promise<void> {
  for (const month of await winsOf(kv, slug)) await kv.hset(WINNERS, month, JSON.stringify({ month }));
}
