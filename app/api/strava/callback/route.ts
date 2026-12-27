import { kv } from "../../../../lib/kv";
import { arrive, stravaOn } from "../../../../lib/strava";
import { goTo, stravaCookie, stravaOrigin } from "../../../../lib/stravaRequest";

/** back from Strava, with a yes or a no */
export async function GET(req: Request) {
  const origin = stravaOrigin(req);
  const store = kv();
  if (!store || !stravaOn()) return goTo(`${origin}/rewards`);
  try {
    const got = await arrive(store, new URL(req.url).searchParams);
    return got.ok ? goTo(`${origin}/rewards?strava=ok`, stravaCookie(got.token)) : goTo(`${origin}/rewards?strava=${got.why}`);
  } catch (e) {
    console.error("strava callback failed", (e as Error).message);
    return goTo(`${origin}/rewards?strava=error`);
  }
}
