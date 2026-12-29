import crypto from "node:crypto";
import type { Kv } from "./kv";
import type { User } from "./profiles";

/**
 * What to tell someone by email (Ralph, Dec 29: "someone liked your run").
 * Kept here until the daily mail goes out (lib/noticeMail.ts), and only for
 * people who switched these emails on. A like that is taken back before then
 * is never mentioned, and the same like is never told twice.
 */
export type NoticeKind = "ran" | "liked" | "liked-route" | "won";
/** what: the route's name. who: the other person's profile id, looked up when the mail is made */
export type Notice = { kind: NoticeKind; item: string; what: string; who?: string };

/** the people something is waiting for */
export const WAITING = "notice:people";
const pendingKey = (userId: string) => `notice:pending:${userId}`;
const toldKey = (userId: string) => `notice:told:${userId}`;
const field = (n: Pick<Notice, "kind" | "item" | "who">) => crypto.createHash("sha256").update(`${n.kind}:${n.item}:${n.who ?? ""}`).digest("hex").slice(0, 24);

export const wantsMail = (u: User) => Boolean(u.notify && u.email && u.noticeKey);

/** never throws: a like must not fail because of an email about it */
export async function note(kv: Kv, to: User | null, n: Notice): Promise<void> {
  try {
    if (!to || !wantsMail(to) || to.id === n.who) return;
    const f = field(n);
    if ((await kv.hall(toldKey(to.id)))[f]) return;
    await kv.hset(pendingKey(to.id), f, JSON.stringify(n));
    await kv.hset(WAITING, to.id, "1");
  } catch (e) {
    console.error("notice not kept", e);
  }
}
export async function unnote(kv: Kv, userId: string, n: Pick<Notice, "kind" | "item" | "who">): Promise<void> {
  await kv.hdel(pendingKey(userId), field(n)).catch((e) => console.error("notice not dropped", e));
}
export const pending = async (kv: Kv, userId: string): Promise<[string, Notice][]> => Object.entries(await kv.hall(pendingKey(userId))).map(([f, n]) => [f, JSON.parse(n) as Notice]);
/** these are in a mail that went out */
export async function told(kv: Kv, userId: string, fields: string[]): Promise<void> {
  for (const f of fields) {
    await kv.hset(toldKey(userId), f, "1");
    await kv.hdel(pendingKey(userId), f);
  }
}
/** `all`: also forget what they were told, for a deleted profile */
export async function dropNotices(kv: Kv, userId: string, all = false): Promise<void> {
  await kv.del(pendingKey(userId));
  await kv.hdel(WAITING, userId);
  if (all) await kv.del(toldKey(userId));
}
