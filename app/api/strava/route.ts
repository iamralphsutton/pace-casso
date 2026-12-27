import { kv } from "../../../lib/kv";
import { siteOf } from "../../../lib/passkeys";
import { tooMany } from "../../../lib/profileRequest";
import { claimReward, cleanEmail, MAX_POINTS, MAX_TRIES } from "../../../lib/rewards";
import { disconnect, recentRuns, runPoints, stravaAccess, StravaError, stravaOn, stravaOpen } from "../../../lib/strava";
import { stravaCookie, stravaToken } from "../../../lib/stravaRequest";

const json = (body: unknown, status = 200, cookie?: string) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...(cookie === undefined ? {} : { "Set-Cookie": cookie }) } });
const no = (error: string, status: number, cookie?: string) => json({ error }, status, cookie);
const AGAIN = "Your Strava connection ran out. Connect again?";

function failed(e: unknown) {
  if (e instanceof StravaError) {
    if (e.why === "gone") return no(AGAIN, 401, stravaCookie(null));
    return no(e.why === "busy" ? "Strava is busy right now. Try again in 15 minutes." : "Strava isn't answering. Try again in a minute.", 503);
  }
  console.error("strava request failed", (e as Error).message);
  return no("Something went wrong on our side. Try again in a minute.", 500);
}

/** can people connect, and if this browser did: their latest runs */
export async function GET(req: Request) {
  const store = kv();
  const state = { on: stravaOn() && store !== null, open: stravaOpen(), runs: null };
  if (!store || !state.on) return json(state);
  try {
    const access = await stravaAccess(store, stravaToken(req));
    return json({ ...state, runs: access ? await recentRuns(access) : null });
  } catch (e) {
    return failed(e);
  }
}

/** { do: "claim", campaign, email, run } -> a ClaimResult and the run's line; { do: "disconnect" } */
export async function POST(req: Request) {
  const store = kv();
  if (!store || !stravaOn()) return no("Strava is switched off right now.", 503);
  if (!siteOf(req.headers.get("origin"))) return no("Open www.pacecasso.com to do this.", 403);
  const body = (await req.json().catch(() => null)) as { do?: unknown; campaign?: unknown; email?: unknown; run?: unknown } | null;
  const token = stravaToken(req);
  try {
    if (body?.do === "disconnect") {
      if (token) await disconnect(store, token);
      return json({ ok: true }, 200, stravaCookie(null));
    }
    if (body?.do !== "claim" || typeof body.campaign !== "string") return no("That did not reach us in one piece. Try again.", 400);
    const email = cleanEmail(body.email);
    if (!email) return no("That email address does not look right.", 400);
    if (typeof body.run !== "string" || !/^\d{1,20}$/.test(body.run)) return no("Pick a run first.", 400);
    if (await tooMany(store, req, "rewards", MAX_TRIES)) return no("That is a lot of tries. Please wait an hour and try again.", 429);
    const access = await stravaAccess(store, token);
    if (!access) return no(AGAIN, 401, stravaCookie(null));
    const points = await runPoints(access, body.run);
    if (!points) return no("That run has no map we can read. Pick another one?", 400);
    if (points.length > MAX_POINTS) return no("That recording is too long.", 400);
    const result = await claimReward(store, body.campaign, email, points);
    if (!result) return no("There is no such reward.", 404);
    // the line goes back to the runner's own screen and is not kept
    const reply = { ...result, line: points.map((p) => [p.lat, p.lng]) };
    if (result.status !== "code" || !token) return json(reply);
    // done: nothing more to read, so let go of their account
    await disconnect(store, token).catch(() => {});
    return json(reply, 200, stravaCookie(null));
  } catch (e) {
    return failed(e);
  }
}
