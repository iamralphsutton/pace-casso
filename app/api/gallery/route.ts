import { decide, entryPoints, isOwner, listEntries } from "../../../lib/galleryStore";
import { kv } from "../../../lib/kv";
import { tooMany } from "../../../lib/profileRequest";
import { getUser } from "../../../lib/profiles";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Ralph's list on /approve: { do: "list" } or { do: "yes" | "no", id, sent } with his key as a bearer token */
export async function POST(req: Request) {
  const store = kv();
  if (!store) return json({ error: "Switched off right now." }, 503);
  try {
    if (!isOwner(req)) {
      if (await tooMany(store, req, "gallery-owner", 30)) return json({ error: "That is a lot of tries. Please wait an hour." }, 429);
      return json({ error: "This page only opens with your private link." }, 401);
    }
    const body = (await req.json().catch(() => null)) as { do?: unknown; id?: unknown; sent?: unknown } | null;
    if (body?.do === "yes" || body?.do === "no") {
      const ok = typeof body.id === "string" && typeof body.sent === "number" && (await decide(store, body.id, body.sent, body.do === "yes"));
      return ok ? json({ ok: true }) : json({ error: "That one was changed or taken back. Here is the list as it is now." }, 409);
    }
    if (body?.do !== "list") return json({ error: "We do not know how to do that." }, 400);
    const all = await listEntries(store);
    const routes = await Promise.all(
      all
        .filter((e) => e.status !== "no")
        .map(async (e) => {
          const [points, user] = await Promise.all([entryPoints(store, e.id), getUser(store, e.userId)]);
          return points && user ? { id: e.id, title: e.title, km: e.km, status: e.status, sent: e.sent, by: user.name, points } : null;
        }),
    );
    return json({ routes: routes.filter((r) => r !== null) });
  } catch (e) {
    console.error("gallery approval failed", e);
    return json({ error: "Something went wrong on our side. Please try again in a minute." }, 500);
  }
}
