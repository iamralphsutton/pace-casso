import { decide, entryPoints, isOwner, isOwnerProfile, listEntries, setOwner } from "../../../lib/galleryStore";
import { kv } from "../../../lib/kv";
import { listRequests, removeRequest, requestLogo } from "../../../lib/logoRequests";
import { siteOf } from "../../../lib/passkeys";
import { sessionToken, tooMany } from "../../../lib/profileRequest";
import { getUser, sessionUser } from "../../../lib/profiles";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Ralph's list on his profile page: { do: "list" }, { do: "yes" | "no", id, sent }
 * { do: "logo", id } or { do: "remove-request", id }. He gets in by being signed in to the profile
 * that { do: "mine" } tied to his private key, or with that key itself.
 */
export async function POST(req: Request) {
  const store = kv();
  if (!store) return json({ error: "Switched off right now." }, 503);
  try {
    const withKey = isOwner(req);
    // only our own pages may use the sign-in cookie
    const user = siteOf(req.headers.get("origin")) ? await sessionUser(store, sessionToken(req)) : null;
    if (!withKey && !(user && (await isOwnerProfile(store, user.id)))) {
      if (await tooMany(store, req, "gallery-owner", 30)) return json({ error: "That is a lot of tries. Please wait an hour." }, 429);
      return json({ error: "Only the owner of the site can do that." }, 401);
    }
    const body = (await req.json().catch(() => null)) as { do?: unknown; id?: unknown; sent?: unknown } | null;
    if (body?.do === "mine") {
      if (!withKey || !user) return json({ error: "Sign in to your profile first." }, 401);
      await setOwner(store, user.id);
      return json({ ok: true });
    }
    // one at a time: all of them together could be too big for one reply
    if (body?.do === "logo") return json({ logo: typeof body.id === "string" ? await requestLogo(store, body.id) : null });
    if (body?.do === "remove-request") {
      if (typeof body.id === "string") await removeRequest(store, body.id);
      return json({ ok: true });
    }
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
    return json({ routes: routes.filter((r) => r !== null), requests: await listRequests(store) });
  } catch (e) {
    console.error("gallery approval failed", e);
    return json({ error: "Something went wrong on our side. Please try again in a minute." }, 500);
  }
}
