import { kv } from "../../../../lib/kv";
import { tooMany } from "../../../../lib/profileRequest";
import { connectUrl, stravaOn } from "../../../../lib/strava";
import { goTo, stravaOrigin } from "../../../../lib/stravaRequest";

/** the "Use my Strava run" button: off to Strava to say yes */
export async function GET(req: Request) {
  const origin = stravaOrigin(req);
  const store = kv();
  if (!store || !stravaOn()) return goTo(`${origin}/rewards`);
  try {
    if (await tooMany(store, req, "strava", 30)) return goTo(`${origin}/rewards?strava=busy`);
    return goTo(await connectUrl(store, origin, new URL(req.url).searchParams.get("phone") === "1"));
  } catch (e) {
    console.error("strava connect failed", (e as Error).message);
    return goTo(`${origin}/rewards?strava=error`);
  }
}
