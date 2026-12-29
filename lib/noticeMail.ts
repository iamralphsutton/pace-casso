import crypto from "node:crypto";
import type { Kv } from "./kv";
import { htmlEscape, mailPage, sendMail, type Mail } from "./mail";
import { dropNotices, pending, told, WAITING, wantsMail, type Notice } from "./notices";
import { getUser, listRuns, saveUser, type User } from "./profiles";

const SITE = "https://www.pacecasso.com";
const MAX_LINES = 8;

/** a name that could turn into a link in someone's inbox is left out */
const safe = (name: string) => (/[:/@]|\.\S/.test(name) ? "Someone" : name);

/** who did it, as they may be named; null when that profile is gone */
async function nameOf(kv: Kv, n: Notice): Promise<string | null> {
  if (!n.who) return "";
  const them = await getUser(kv, n.who);
  if (!them) return null;
  if (n.kind !== "ran") return safe(them.name);
  // a run is only theirs to show: the name goes along when the run is on a public page
  const open = them.shown && (await listRuns(kv, them.id)).some((r) => r.routeId === n.item && !r.hidden);
  return open ? safe(them.name) : "Someone";
}

/** "Sam", "Sam and Ann", "Sam, Ann and 3 others" */
export function people(names: string[]): string {
  const known = [...new Set(names.filter((n) => n !== "Someone"))].slice(0, 2);
  const rest = names.length - known.length;
  if (!known.length) return names.length === 1 ? "Someone" : `${names.length} people`;
  if (!rest) return known.join(" and ");
  return `${known.join(", ")} and ${rest} ${rest === 1 ? "other" : "others"}`;
}

const SAYS: Record<Notice["kind"], (who: string, what: string) => string> = {
  won: (_, what) => `Your run of ${what} is PCR of the month! The badge is on your profile`,
  ran: (who, what) => `${who} ran ${what}, the route you made`,
  liked: (who, what) => `${who} liked your run of ${what}`,
  "liked-route": (who, what) => `${who} liked your route ${what}`,
};
const ORDER = Object.keys(SAYS) as Notice["kind"][];

/** one line for each thing, however many people did it; the best news first */
async function linesFor(kv: Kv, notices: Notice[]): Promise<string[]> {
  const groups = new Map<string, { n: Notice; names: string[] }>();
  for (const n of [...notices].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))) {
    const name = await nameOf(kv, n);
    if (name === null) continue;
    const key = `${n.kind}:${n.item}`;
    const g = groups.get(key) ?? { n, names: [] };
    g.names.push(name);
    groups.set(key, g);
  }
  return [...groups.values()].map(({ n, names }) => SAYS[n.kind](people(names), n.what));
}

export function noticeMail(user: User, lines: string[]): Mail {
  const q = `u=${user.id}&k=${user.noticeKey}`;
  const off = `${SITE}/emails-off?${q}`;
  const more = lines.length - MAX_LINES;
  const shown = [...lines.slice(0, MAX_LINES).map((l) => `${l}.`.replace(/([!?])\.$/, "$1")), ...(more > 0 ? [`And ${more} more.`] : [])];
  return {
    to: user.email!,
    subject: lines.length > 1 ? `${lines[0]}, and more` : lines[0],
    html: mailPage(`Hi ${user.name}`, shown, { label: "Open my profile", href: `${SITE}/profile` }).replace(
      /<\/div><\/div>$/,
      `<p style="margin:8px 0 0;font-size:12px;color:#6b7280">At most one of these a day. <a href="${htmlEscape(off)}" style="color:#6b7280">Turn them off</a></p></div></div>`,
    ),
    text: `Hi ${user.name}\n\n${shown.join("\n")}\n\n${SITE}/profile\n\nAt most one of these a day. Turn them off:\n${off}`,
    // the mail program's own unsubscribe button
    headers: { "List-Unsubscribe": `<${SITE}/api/emails-off?${q}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

/** once a day: one mail to everybody something is waiting for. Safe to run twice */
export async function sendNotices(kv: Kv, send: (m: Mail) => Promise<boolean> = sendMail, now = Date.now()): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;
  const day = new Date(now).toISOString().slice(0, 10);
  for (const id of Object.keys(await kv.hall(WAITING))) {
    try {
      const user = await getUser(kv, id);
      if (!user || !wantsMail(user)) {
        await dropNotices(kv, id);
        continue;
      }
      if (await kv.get(`notice:last:${id}`)) continue;
      const waiting = await pending(kv, id);
      const lines = await linesFor(kv, waiting.map(([, n]) => n));
      if (lines.length) {
        if (!(await send({ ...noticeMail(user, lines), once: `notice-${id}-${day}` }))) {
          // it stays, for tomorrow's
          failed++;
          continue;
        }
        sent++;
        // a little under a day: tomorrow's round may start some minutes earlier
        await kv.set(`notice:last:${id}`, "1", 20 * 3600);
      }
      await told(kv, id, waiting.map(([f]) => f));
      // something that came in while this was going out stays for tomorrow
      if (!(await pending(kv, id)).length) await dropNotices(kv, id);
    } catch (e) {
      failed++;
      console.error("notice mail failed", e);
    }
  }
  return { sent, failed };
}

/** the switch on the profile; the key makes the "turn them off" link work without signing in */
export const withNotify = (user: User, on: boolean): User => ({ ...user, notify: on && Boolean(user.email), noticeKey: user.noticeKey ?? crypto.randomBytes(16).toString("hex") });

/** from the link in a mail; false when the link is not right */
export async function turnOff(kv: Kv, id: unknown, key: unknown): Promise<boolean> {
  if (typeof id !== "string" || typeof key !== "string" || !/^[0-9a-f-]{36}$/.test(id) || !/^[0-9a-f]{32}$/.test(key)) return false;
  const user = await getUser(kv, id);
  if (!user?.noticeKey || !crypto.timingSafeEqual(Buffer.from(user.noticeKey), Buffer.from(key))) return false;
  await saveUser(kv, { ...user, notify: false });
  await dropNotices(kv, id);
  return true;
}
