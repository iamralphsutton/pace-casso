import { withNotify } from "../../../lib/noticeMail";
import { dropNotices } from "../../../lib/notices";
import { openMonth } from "../../../lib/monthName";
import { winsOf } from "../../../lib/pcrMonth";
import { cleanDrawn } from "../../../lib/keepRoute";
import { kv, type Kv } from "../../../lib/kv";
import { mailOn, mailPage, sendMail } from "../../../lib/mail";
import { addOptions, addPasskey, signIn, signInOptions, siteOf } from "../../../lib/passkeys";
import { sessionCookie, sessionToken, tooMany } from "../../../lib/profileRequest";
import { cleanEmail, cleanPoints } from "../../../lib/rewards";
import { loadDrawJob } from "../../../lib/drawJob";
import { cleanZip } from "../../../lib/zip";
import { cleanLine, sameDrawing } from "../../../lib/routeEdit";
import { entriesOf, isOwnerProfile, sendToGallery, takeBack } from "../../../lib/galleryStore";
import { getRun } from "../../../lib/allRuns";
import { followerCount, followsOf, GALLERY, likesOf, runId } from "../../../lib/social";
import {
  addFriend,
  addRun,
  cleanName,
  cleanPhoto,
  createUser,
  deleteUser,
  endSession,
  friendArrived,
  galleryStatus,
  getPhoto,
  getUser,
  isFirst50,
  linksForEmail,
  linkUser,
  listOwnRoutes,
  listRuns,
  makeLink,
  newFriendLink,
  noteEmail,
  removeOwnRoute,
  renewSession,
  runnersGallery,
  saveOwnRoute,
  saveUser,
  sessionUser,
  setPhoto,
  setRouteHidden,
  setRunHidden,
  setShown,
  signOutEverywhere,
  startSession,
  waitingFriends,
  type SavedRun,
  type User,
} from "../../../lib/profiles";

const json = (body: unknown, status = 200, cookie?: string) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...(cookie === undefined ? {} : { "Set-Cookie": cookie }) } });
const no = (error: string, status: number) => json({ error }, status);
const OFF = "Profiles are switched off right now. Please try again later.";
/** the parts of a profile someone types in; null with a reason when one is wrong */
function details(body: Record<string, unknown>): { name: string; email?: string; city?: string; zip?: string } | { error: string } {
  const name = cleanName(body.name);
  if (!name) return { error: "Type a name, up to 40 letters." };
  const typed = (v: unknown) => typeof v === "string" && v.trim() !== "";
  const email = typed(body.email) ? cleanEmail(body.email) : undefined;
  if (email === null) return { error: "That email address does not look right." };
  const city = typed(body.city) ? cleanName(body.city) : undefined;
  if (city === null) return { error: "That city name is too long." };
  const zip = typed(body.zip) ? cleanZip(body.zip) : undefined;
  if (zip === null) return { error: "A zip code is five numbers." };
  return { name, email, city, zip };
}
const OOPS = "Something went wrong on our side. Please try again in a minute.";

/** the names behind the likes on someone's runs, and all their likes together. Only the runner gets the names */
async function likesFor(store: Kv, user: User, runs: SavedRun[]) {
  const [mine, gallery, entries] = await Promise.all([user.slug ? likesOf(store, user.slug) : new Map<string, string[]>(), likesOf(store, GALLERY), entriesOf(store, user.id)]);
  const names = new Map(await Promise.all([...new Set([...mine.values()].flat())].slice(0, 100).map(async (id) => [id, (await getUser(store, id))?.name] as const)));
  const withLikes = runs.map((r) => {
    const who = mine.get(runId(user.id, r.key ?? `${r.routeId}:${r.at}`)) ?? [];
    return { ...r, brand: getRun(r.routeId)?.brand, likes: who.length, likedBy: who.flatMap((id) => names.get(id) ?? []).slice(0, 20) };
  });
  const onRoutes = entries.reduce((n, e) => n + (e.status === "yes" ? (gallery.get(e.id)?.length ?? 0) : 0), 0);
  return { runs: withLikes, likes: onRoutes + withLikes.reduce((n, r) => n + (r.hidden ? 0 : r.likes), 0) };
}

/** who is signed in, and their runs */
export async function GET(req: Request) {
  const store = kv();
  if (!store) return no(OFF, 503);
  try {
    const token = sessionToken(req);
    const user = await sessionUser(store, token);
    if (!user || !token) return json({ mail: mailOn(), user: null, runs: [], routes: [], friends: [] });
    const [photo, runs, routes, friends, first50, gallery, owner] = await Promise.all([
      user.hasPhoto ? getPhoto(store, user.id) : null,
      listRuns(store, user.id),
      listOwnRoutes(store, user.id),
      waitingFriends(store, user),
      user.shown && user.slug ? isFirst50(store, user.slug) : false,
      runnersGallery(store, 60, user.id),
      isOwnerProfile(store, user.id),
      renewSession(store, user, token),
      // profiles from before Dec 26 are not in the list of addresses yet
      noteEmail(store, user.id, user.email, user.email),
    ]);
    const { name, email, city, zip, slug, shown } = user;
    const [sent, liked, followers, follows, months] = await Promise.all([galleryStatus(store, user.id, routes), likesFor(store, user, runs), slug ? followerCount(store, slug) : 0, followsOf(store, user.id), slug ? winsOf(store, slug) : []]);
    // to pick from when adding a run
    const runners = gallery.map((r) => ({ id: r.id, title: `${r.title} by ${r.by?.name}`, km: r.distanceKm }));
    return json({ mail: mailOn(), month: openMonth(Date.now()), user: { name, email, city, zip, photo, slug, shown: Boolean(shown), first50, owner, passkeys: user.passkeys.length, likes: liked.likes, followers, follows: follows.size, notify: Boolean(user.notify), months }, runs: liked.runs, routes, sent, runners, friends }, 200, sessionCookie(token));
  } catch (e) {
    console.error("profile read failed", e);
    return no(OOPS, 500);
  }
}

/** { do: "create" | "sign-in" | ... }, see the switch */
export async function POST(req: Request) {
  const store = kv();
  if (!store) return no(OFF, 503);
  // only our own pages may ask: the cookie alone must not be enough
  const site = siteOf(req.headers.get("origin"));
  if (!site) return no("Open www.pacecasso.com to use your profile.", 403);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return no("That did not reach us in one piece. Try again.", 400);

  try {
    if (await tooMany(store, req, "profile", 120)) return no("That is a lot of tries. Please wait an hour and try again.", 429);
    const enter = async (user: User) => json({ ok: true }, 200, sessionCookie(await startSession(store, user)));
    const token = sessionToken(req);
    const user = await sessionUser(store, token);

    // without being signed in
    switch (body.do) {
      case "create": {
        // the page lost track of who is signed in: a second profile would shut them out of the first
        if (user) return no("You are signed in already. Reload the page to see your profile.", 409);
        const d = details(body);
        if ("error" in d) return no(d.error, 400);
        if (await tooMany(store, req, "profile:create", 20)) return no("That is a lot of new profiles. Please wait an hour.", 429);
        const made = withNotify({ ...(await createUser(store, d.name)), ...d }, body.notify === true);
        await saveUser(store, made);
        await noteEmail(store, made.id, undefined, made.email);
        return await enter(made);
      }
      case "mail-link": {
        if (!mailOn()) return no("We cannot send email yet.", 503);
        const email = cleanEmail(body.email);
        if (!email) return no("That email address does not look right.", 400);
        if (await tooMany(store, req, "profile:mail", 10)) return no("That is a lot of tries. Please wait an hour.", 429);
        const found = await linksForEmail(store, email);
        for (const f of found)
          await sendMail({
            to: f.to,
            subject: "Your way back into PaceCasso",
            html: mailPage(`Hi ${f.name}`, ["Press the button to open your profile. It works for one hour.", "Did you not ask for this? Then you can ignore this message; nothing has changed."], { label: "Open my profile", href: `${site.origin}/profile#open=${f.link}` }),
            text: `Hi ${f.name}\n\nOpen your profile (works for one hour):\n${site.origin}/profile#open=${f.link}\n\nDid you not ask for this? Then you can ignore this message.`,
          });
        // the same answer either way: it must not tell who has a profile
        return json({ ok: true });
      }
      case "sign-in-options":
        return json(await signInOptions(store, site));
      case "sign-in": {
        const found = await signIn(store, site, body.reply);
        return found ? await enter(found) : no("We could not find a profile for that. Use your private link, or make a new profile.", 400);
      }
      case "link-look":
      case "link-open": {
        const theirs = await linkUser(store, body.link);
        if (!theirs) return no("This link has run out or was replaced by a newer one. Ask whoever sent it for a new one.", 400);
        if (body.do === "link-look") return json({ name: theirs.name, mine: theirs.id === user?.id });
        await friendArrived(store, theirs);
        return await enter(theirs);
      }
    }

    if (!user || !token) return no("Sign in first.", 401);
    switch (body.do) {
      case "update": {
        const d = details(body);
        if ("error" in d) return no(d.error, 400);
        // photo: a new picture, null to take it away, left out to keep it
        const photo = body.photo == null ? null : cleanPhoto(body.photo);
        if (body.photo != null && !photo) return no("We could not use that picture. Try another one.", 400);
        if (body.photo !== undefined) await setPhoto(store, user.id, photo);
        const next = withNotify({ ...user, email: undefined, city: undefined, zip: undefined, ...d, hasPhoto: body.photo === undefined ? user.hasPhoto : Boolean(photo) }, body.notify === undefined ? Boolean(user.notify) : body.notify === true);
        await saveUser(store, next);
        if (!next.notify) await dropNotices(store, user.id);
        await noteEmail(store, user.id, user.email, d.email);
        return json({ ok: true });
      }
      case "notify":
        if (body.on === true && !user.email) return no("Add your email first.", 400);
        await saveUser(store, withNotify(user, body.on === true));
        if (body.on !== true) await dropNotices(store, user.id);
        return json({ ok: true });
      case "show":
        await setShown(store, user, body.shown === true);
        return json({ ok: true });
      case "hide-run":
        return typeof body.key === "string" && (await setRunHidden(store, user, body.key, body.hidden === true)) ? json({ ok: true }) : no("We could not find that run.", 404);
      case "save-route": {
        const title = cleanName(body.title);
        if (!title) return no("Give the route a name, up to 40 letters.", 400);
        const job = typeof body.job === "string" && /^[0-9a-f]{32}$/.test(body.job) ? await loadDrawJob(body.job) : null;
        const route = job?.status === "done" && Number.isInteger(body.index) ? job.routes[body.index as number] : undefined;
        if (!route) return no("We could not find that drawing any more. Drawings are kept for 60 days.", 404);
        // points: the drawing with this person's own changes (Edit route)
        const edited = body.points === undefined ? null : cleanLine(body.points);
        if (body.points !== undefined && !(edited && sameDrawing(route.points, edited))) return no("We could not read your changes to this route. Open the drawing and edit it again.", 400);
        return (await saveOwnRoute(store, user, `${body.job}-${body.index}`, title, edited ?? route.points)) === "saved" ? json({ ok: true }) : no("You have 50 saved routes. Remove one first.", 400);
      }
      case "save-drawn": {
        // drawn by hand on the map: there is no copy of it here to compare with
        const title = cleanName(body.title);
        if (!title) return no("Give the route a name, up to 40 letters.", 400);
        const points = cleanDrawn(body.points);
        if (!points) return no("We could not read that route. Open your drawing and try again.", 400);
        return (await saveOwnRoute(store, user, `drawn-${JSON.stringify(points)}`, title, points)) === "saved" ? json({ ok: true }) : no("You have 50 saved routes. Remove one first.", 400);
      }
      case "hide-route":
        return typeof body.id === "string" && (await setRouteHidden(store, user, body.id, body.hidden === true)) ? json({ ok: true }) : no("We could not find that route.", 404);
      case "send-route": {
        const route = (await listOwnRoutes(store, user.id)).find((r) => r.id === body.id);
        if (!route) return no("We could not find that route.", 404);
        const how = await sendToGallery(store, user.id, route);
        if (how === "full") return no("You have 5 routes waiting. Give us a moment to look at those first.", 400);
        if (how === "no") return no("We had a look at this one already. Change it and you can send it again.", 400);
        return json({ ok: true });
      }
      case "unsend-route":
        if (typeof body.id === "string") await takeBack(store, user.id, body.id);
        return json({ ok: true });
      case "remove-route":
        if (typeof body.id === "string") await removeOwnRoute(store, user, body.id);
        return json({ ok: true });
      case "add-passkey-options":
        return json(await addOptions(store, site, user));
      case "add-passkey":
        return (await addPasskey(store, site, user, body.reply)) ? json({ ok: true }) : no("That did not work. Please try again.", 400);
      case "make-link":
        // after the #: browsers never send that part to a server, so it stays out of logs
        return json({ link: `${site.origin}/profile#open=${await makeLink(store, user)}` });
      case "create-friend": {
        const name = cleanName(body.name);
        if (!name) return no("Type a name, up to 40 letters.", 400);
        if (await tooMany(store, req, "profile:create", 20)) return no("That is a lot of new profiles. Please wait an hour.", 429);
        return json({ name, link: `${site.origin}/profile#open=${(await addFriend(store, user, name)).link}` });
      }
      case "friend-link": {
        const made = await newFriendLink(store, user, body.id);
        return made ? json({ name: made.name, link: `${site.origin}/profile#open=${made.link}` }) : no("They have opened their profile already, so only they can make a link for it.", 400);
      }
      case "add-run": {
        const points = cleanPoints(body.points);
        if (!points || typeof body.routeId !== "string") return no("We could not read a run in that file.", 400);
        const result = await addRun(store, user, body.routeId, points);
        return result ? json(result) : no("There is no such route.", 404);
      }
      case "sign-out":
        await endSession(store, token);
        return json({ ok: true }, 200, sessionCookie(null));
      case "sign-out-everywhere":
        // this device stays in
        return await enter(await signOutEverywhere(store, user));
      case "delete":
        await deleteUser(store, user);
        await endSession(store, token);
        return json({ ok: true }, 200, sessionCookie(null));
    }
    return no("We do not know how to do that.", 400);
  } catch (e) {
    console.error("profile request failed", e);
    return no(OOPS, 500);
  }
}
