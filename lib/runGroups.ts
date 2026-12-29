/**
 * One card per picture (Ralph, Dec 29: two GAS and two Apples side by side "looks
 * like a mistake"). Routes with the same `group` share a card, with a tab each.
 */
export type Grouped = { id: string; group?: string };

/** in the order given; a group stands where its first route does, and opens on that one */
export function groupRuns<T extends Grouped>(runs: T[]): T[][] {
  const at = new Map<string, T[]>();
  for (const r of runs) {
    const key = r.group ? `group:${r.group}` : r.id;
    const has = at.get(key);
    if (has) has.push(r);
    else at.set(key, [r]);
  }
  return [...at.values()];
}
