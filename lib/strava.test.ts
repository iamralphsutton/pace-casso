import assert from "node:assert";
import { GET as LOOK, POST } from "../app/api/strava/route";
import { GET as BACK } from "../app/api/strava/callback/route";
import { GET as CONNECT } from "../app/api/strava/connect/route";
import { REWARD_CAMPAIGNS } from "./rewardCampaigns";
import { kv } from "./kv";
import type { LatLng } from "./turnCues";

const line = REWARD_CAMPAIGNS[0].routes[0].route.points as LatLng[];
const T0 = Math.floor((Date.now() - 9e6) / 1000) * 1000;

/** the run as Strava hands it over: places and seconds, side by side */
function streams() {
  const latlng: number[][] = [];
  const time: number[] = [];
  let t = 0;
  let k = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const d = Math.hypot((b[0] - a[0]) * 110540, (b[1] - a[1]) * 84400);
    const n = Math.max(1, Math.round(d / 9));
    for (let s = 0; s < n; s++, k++) {
      latlng.push([a[0] + ((b[0] - a[0]) * s) / n + (Math.sin(k / 7) * 5) / 110540, a[1] + ((b[1] - a[1]) * s) / n + (Math.cos(k / 9) * 5) / 84400]);
      time.push(Math.round(t));
      t += d / n / 2.8;
    }
  }
  return { latlng, time };
}

async function main() {
  const env = process.env;
  for (const k of ["STRAVA_CLIENT_ID", "STRAVA_CLIENT_SECRET", "STRAVA_OPEN"]) delete env[k];
  const at = (path: string, cookie = "") => new Request(`http://localhost:3000${path}`, { headers: { cookie, "x-forwarded-for": "7.7.7.7" } });
  const post = (body: unknown, cookie = "", origin = "http://localhost:3000") =>
    POST(new Request("http://localhost:3000/api/strava", { method: "POST", headers: { origin, cookie, "x-forwarded-for": "7.7.7.7" }, body: JSON.stringify(body) }));
  const look = async (cookie = "") => (await LOOK(at("/api/strava", cookie))).json();

  // a pretend Strava
  const s = streams();
  const asked: string[] = [];
  let scope = "read,activity:read";
  let answer = 200;
  let asList = false;
  const real = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    assert.strictEqual(url.origin, "https://www.strava.com", "nobody else is called");
    asked.push(url.pathname);
    const h = new Headers(init?.headers);
    if (url.pathname === "/oauth/token") {
      const b = init!.body as URLSearchParams;
      assert.deepStrictEqual([b.get("client_id"), b.get("client_secret"), b.get("grant_type")], ["12", "shh", "authorization_code"]);
      return b.get("code") === "good" ? Response.json({ access_token: "their-key", refresh_token: "never-kept", scope }) : Response.json({}, { status: 400 });
    }
    if (url.pathname === "/oauth/revoke") {
      assert.strictEqual(h.get("authorization"), `Basic ${Buffer.from("12:shh").toString("base64")}`);
      assert.strictEqual((init!.body as URLSearchParams).get("token"), "their-key");
      return new Response(null, { status: 200 });
    }
    assert.strictEqual(h.get("authorization"), "Bearer their-key");
    if (answer !== 200) return Response.json({}, { status: answer });
    if (url.pathname === "/api/v3/athlete/activities")
      return Response.json([
        { id: 5, name: "GAS!", start_date: new Date(T0).toISOString(), distance: 6100, sport_type: "Run" },
        { id: 6, name: "Bike", start_date: new Date(T0).toISOString(), distance: 9000, sport_type: "Ride" },
        { id: 7, name: "Typed in", start_date: new Date(T0).toISOString(), distance: 9000, sport_type: "Run", manual: true },
        { id: 8, name: "Treadmill", start_date: new Date(T0).toISOString(), distance: 9000, sport_type: "Run", trainer: true },
        { id: 9, name: "Half of it", start_date: new Date(T0).toISOString(), distance: 3000, sport_type: "Run" },
      ]);
    const m = url.pathname.match(/^\/api\/v3\/activities\/(\d+)\/streams$/);
    assert.ok(m && url.searchParams.get("keys") === "latlng,time" && url.searchParams.get("key_by_type") === "true", url.href);
    const n = m[1] === "9" ? Math.floor(s.time.length / 2) : s.time.length;
    const [p, t] = [s.latlng.slice(0, n), s.time.slice(0, n)];
    return Response.json(asList ? [{ type: "latlng", data: p }, { type: "time", data: t }] : { latlng: { data: p }, time: { data: t } });
  }) as typeof fetch;

  const connect = async (path = "/api/strava/connect") => new URL((await CONNECT(at(path))).headers.get("location")!);
  const back = async (q: string) => {
    const r = await BACK(at(`/api/strava/callback?${q}`));
    return { to: r.headers.get("location")!.replace("http://localhost:3000", ""), cookie: r.headers.get("set-cookie") ?? "" };
  };
  const arrive = async () => (await back(`code=good&state=${(await connect()).searchParams.get("state")}`)).cookie.split(";")[0];

  try {
    // off until the keys are set
    assert.deepStrictEqual(await look(), { on: false, open: false, runs: null });
    assert.strictEqual((await connect()).pathname, "/rewards");
    assert.strictEqual((await post({ do: "claim" })).status, 503);

    Object.assign(env, { STRAVA_CLIENT_ID: "12", STRAVA_CLIENT_SECRET: "shh" });
    assert.deepStrictEqual(await look(), { on: true, open: false, runs: null }, "on, but not for everyone yet");
    env.STRAVA_OPEN = "1";
    assert.strictEqual((await look()).open, true);

    const web = await connect();
    assert.strictEqual(web.origin + web.pathname, "https://www.strava.com/oauth/authorize");
    assert.strictEqual(web.searchParams.get("scope"), "activity:read");
    assert.strictEqual(web.searchParams.get("redirect_uri"), "http://localhost:3000/api/strava/callback");
    assert.ok(!web.href.includes("shh"));
    assert.strictEqual((await connect("/api/strava/connect?phone=1")).pathname, "/oauth/mobile/authorize");

    // coming back
    const state = web.searchParams.get("state");
    const first = await back(`code=good&state=${state}`);
    assert.strictEqual(first.to, "/rewards?strava=ok");
    assert.ok(/HttpOnly; SameSite=Lax; Max-Age=3600/.test(first.cookie) && !first.cookie.includes("their-key"));
    assert.strictEqual((await back(`code=good&state=${state}`)).to, "/rewards?strava=error", "a state works once");
    assert.strictEqual((await back("code=good&state=made-up")).to, "/rewards?strava=error");
    assert.strictEqual((await back(`error=access_denied&state=${(await connect()).searchParams.get("state")}`)).to, "/rewards?strava=no");
    assert.strictEqual((await back(`code=bad&state=${(await connect()).searchParams.get("state")}`)).to, "/rewards?strava=error");
    scope = "read";
    assert.strictEqual((await back(`code=good&state=${(await connect()).searchParams.get("state")}`)).to, "/rewards?strava=scope", "the box was unticked");
    assert.strictEqual(asked.at(-1), "/oauth/revoke", "useless keys are given back");
    scope = "read,activity:read";

    // the list
    const me = first.cookie.split(";")[0];
    assert.deepStrictEqual((await look(me)).runs, [
      { id: "5", name: "GAS!", at: T0, meters: 6100 },
      { id: "9", name: "Half of it", at: T0, meters: 3000 },
    ]);
    assert.strictEqual((await look("pc_strava=somebody-elses-made-up-token")).runs, null);

    // claiming
    const ask = { do: "claim", campaign: "gas-digital", email: "s@example.com", run: "5" };
    assert.strictEqual((await post(ask, me, "https://evil.com")).status, 403);
    assert.strictEqual((await post(ask)).status, 401);
    for (const bad of [{ email: "x" }, { run: "5/../6" }, { run: 5 }, { run: "99" }, { run: "6" }]) assert.strictEqual((await post({ ...ask, ...bad }, me)).status, 400, JSON.stringify(bad));
    assert.strictEqual((await post({ ...ask, campaign: "nike" }, me)).status, 404);
    assert.strictEqual((await (await post({ ...ask, run: "9" }, me)).json()).status, "failed");
    assert.ok((await look(me)).runs, "still connected, to pick another");
    answer = 429;
    assert.strictEqual((await post(ask, me)).status, 503);
    answer = 200;
    const res = await post(ask, me);
    const won = await res.json();
    assert.ok(won.status === "code" && /^TEST-/.test(won.code) && won.line.length === s.time.length, JSON.stringify(won.status));
    assert.ok(/Max-Age=0/.test(res.headers.get("set-cookie")!));
    assert.strictEqual(asked.at(-1), "/oauth/revoke", "done means disconnected");
    assert.strictEqual((await look(me)).runs, null);

    // the same run again: the same code for them, nothing for a friend. And the other shape of answer
    asList = true;
    assert.strictEqual((await (await post(ask, await arrive())).json()).code, won.code);
    assert.strictEqual((await (await post({ ...ask, email: "friend@example.com" }, await arrive())).json()).status, "run-used");

    // access taken away on Strava's side
    const last = await arrive();
    answer = 401;
    const lost = await LOOK(at("/api/strava", last));
    assert.ok(lost.status === 401 && /Max-Age=0/.test(lost.headers.get("set-cookie")!));
    answer = 200;
    assert.strictEqual((await post({ do: "disconnect" }, last)).status, 200);
    assert.strictEqual((await look(last)).runs, null);
    assert.ok(kv());
    console.log("strava: all passed");
  } finally {
    globalThis.fetch = real;
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
