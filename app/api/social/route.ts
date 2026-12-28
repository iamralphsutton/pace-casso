import { follow, like } from "../../../lib/feed";
import { kv } from "../../../lib/kv";
import { siteOf } from "../../../lib/passkeys";
import { sessionToken, tooMany } from "../../../lib/profileRequest";
import { sessionUser } from "../../../lib/profiles";
import { GALLERY } from "../../../lib/social";

const no = (error: string, status: number) => Response.json({ error }, { status });
const SLUG = /^[0-9a-f]{16}$/;

/** { do: "like", owner, item, on } or { do: "follow", slug, on } */
export async function POST(req: Request) {
  const store = kv();
  if (!store) return no("Switched off right now.", 503);
  // only our own pages may use the sign-in cookie
  if (!siteOf(req.headers.get("origin"))) return no("Open www.pacecasso.com first.", 403);
  try {
    const user = await sessionUser(store, sessionToken(req));
    if (!user) return no("Sign in first.", 401);
    if (await tooMany(store, req, "social", 300)) return no("Easy there. Try again in an hour.", 429);
    const b = (await req.json().catch(() => null)) as { do?: unknown; owner?: unknown; item?: unknown; slug?: unknown; on?: unknown } | null;
    let problem: string | null = "We do not know how to do that.";
    if (b?.do === "like" && typeof b.owner === "string" && (b.owner === GALLERY || SLUG.test(b.owner)) && typeof b.item === "string" && /^[\w-]{1,60}$/.test(b.item))
      problem = await like(store, user, b.owner, b.item, b.on === true);
    else if (b?.do === "follow" && typeof b.slug === "string" && SLUG.test(b.slug)) problem = await follow(store, user, b.slug, b.on === true);
    return problem ? no(problem, 400) : Response.json({ ok: true });
  } catch (e) {
    console.error("like or follow failed", e);
    return no("Something went wrong on our side. Try again in a minute.", 500);
  }
}
