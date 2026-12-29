import { kv } from "../../../lib/kv";
import { turnOff } from "../../../lib/noticeMail";
import { tooMany } from "../../../lib/profileRequest";

/**
 * Turns off the "someone liked your run" emails. The key in the address is the
 * only proof needed: mail programs call this themselves for their own
 * unsubscribe button, without a sign-in. Only a POST does it, because spam
 * filters open every link in a mail.
 */
export async function POST(req: Request) {
  const store = kv();
  const url = new URL(req.url);
  if (!store) return new Response("Try again later.", { status: 503 });
  try {
    if (await tooMany(store, req, "emails-off", 60)) return new Response("Try again in an hour.", { status: 429 });
    const ok = await turnOff(store, url.searchParams.get("u"), url.searchParams.get("k"));
    // relative: the page they came from, on whichever address that was
    return new Response(null, { status: 303, headers: { Location: `/emails-off?${ok ? "done" : "wrong"}=1` } });
  } catch (e) {
    console.error("emails not turned off", e);
    return new Response("Something went wrong on our side. Try again in a minute.", { status: 500 });
  }
}
