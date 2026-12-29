import { kv } from "../../../lib/kv";
import { siteOf } from "../../../lib/passkeys";
import { tooMany } from "../../../lib/profileRequest";
import { shareRoute } from "../../../lib/sharedRoutes";

const no = (error: string, status: number) => Response.json({ error }, { status });

/** { points } -> { id }: the route gets a page of its own, /run/<id> */
export async function POST(req: Request) {
  const store = kv();
  if (!store) return no("Sharing is switched off right now.", 503);
  if (!siteOf(req.headers.get("origin"))) return no("Open www.pacecasso.com first.", 403);
  try {
    if (await tooMany(store, req, "share", 60)) return no("Easy there. Try again in an hour.", 429);
    const body = (await req.json().catch(() => null)) as { points?: unknown } | null;
    const id = await shareRoute(store, body?.points);
    return id ? Response.json({ id }) : no("That route can't be shared.", 400);
  } catch (e) {
    console.error("sharing failed", e);
    return no("Something went wrong on our side. Try again in a minute.", 500);
  }
}
