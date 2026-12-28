import crypto from "node:crypto";
import type { Kv } from "./kv";
import { cleanEmail } from "./rewards";

/**
 * Companies that want their logo run (Ralph, Dec 28: a proper form on
 * /sponsors, not an email window). Each one is kept until Ralph removes it;
 * he reads them on his own profile page.
 */
export type LogoRequest = {
  id: string;
  sent: number;
  company: string;
  website: string;
  name: string;
  email: string;
  /** what a runner gets for running the logo */
  offer: string;
  note?: string;
  hasLogo: boolean;
};

const TABLE = "logos:sent";
const logoKey = (id: string) => `logos:picture:${id}`;
/** stops a flood from filling the storage */
export const MAX_REQUESTS = 300;
/** the form shrinks the logo to fit (components/LogoForm.tsx) */
export const MAX_LOGO = 900_000;

const words = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const s = v.replace(/[\p{C}\s]+/gu, " ").trim();
  return s && s.length <= max ? s : null;
};

/** "acme.com" and "https://acme.com/shop" are both fine; anything that is not a web address is not */
export function cleanWebsite(v: unknown): string | null {
  const s = words(v, 200);
  if (!s) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`);
    return /^https?:$/.test(u.protocol) && /^[^.]+(\.[^.]+)+$/.test(u.hostname) && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}

export function cleanLogo(v: unknown): string | null {
  if (typeof v !== "string" || v.length > MAX_LOGO) return null;
  const m = v.match(/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!m) return null;
  const b = Buffer.from(m[2], "base64");
  const start = m[1] === "png" ? [0x89, 0x50, 0x4e, 0x47] : [0xff, 0xd8, 0xff];
  return start.every((x, i) => b[i] === x) ? v : null;
}

export type Sent = Omit<LogoRequest, "id" | "sent" | "hasLogo"> & { logo: string | null };
/** the form as typed, or what is wrong with it */
export function readForm(body: Record<string, unknown>): Sent | { error: string } {
  const company = words(body.company, 80);
  if (!company) return { error: "What's the company called?" };
  const website = cleanWebsite(body.website);
  if (!website) return { error: "That website doesn't look right. Try yourcompany.com." };
  const name = words(body.name, 80);
  if (!name) return { error: "What's your name?" };
  const email = cleanEmail(body.email);
  if (!email) return { error: "That email address doesn't look right." };
  const offer = words(body.offer, 500);
  if (!offer) return { error: "What do runners get? Up to 500 letters." };
  const typedNote = typeof body.note === "string" && body.note.trim() !== "";
  const note = typedNote ? words(body.note, 1000) : undefined;
  if (note === null) return { error: "That note is too long. Up to 1000 letters." };
  const logo = body.logo == null ? null : cleanLogo(body.logo);
  if (body.logo != null && !logo) return { error: "We couldn't use that logo. Try a PNG or JPG." };
  return { company, website, name, email, offer, ...(note ? { note } : {}), logo };
}

export async function saveRequest(kv: Kv, { logo, ...rest }: Sent, now = Date.now()): Promise<LogoRequest | null> {
  if (Object.keys(await kv.hall(TABLE)).length >= MAX_REQUESTS) return null;
  const made: LogoRequest = { ...rest, id: crypto.randomUUID(), sent: now, hasLogo: Boolean(logo) };
  if (logo) await kv.set(logoKey(made.id), logo);
  await kv.hset(TABLE, made.id, JSON.stringify(made));
  return made;
}
export const listRequests = async (kv: Kv): Promise<LogoRequest[]> =>
  Object.values(await kv.hall(TABLE))
    .map((r) => JSON.parse(r) as LogoRequest)
    .sort((a, b) => b.sent - a.sent);
export const requestLogo = (kv: Kv, id: string) => kv.get(logoKey(id));
export async function removeRequest(kv: Kv, id: string): Promise<void> {
  await kv.hdel(TABLE, id);
  await kv.del(logoKey(id));
}
