import assert from "node:assert";
import { GET as ME } from "../app/api/profile/route";
import { POST } from "../app/api/social/route";
import { DEMO_RUNNERS } from "./demoRunners";
import { followingFeed } from "./feed";
import { decide, entriesOf, sendToGallery } from "./galleryStore";
import { kv } from "./kv";
import { addRun, createUser, deleteUser, listOwnRoutes, listRuns, publicProfile, saveOwnRoute, setRunHidden, setShown, startSession, type User } from "./profiles";
import { getRun } from "./allRuns";
import type { RunPoint } from "./runCheck";
import { followsOf, GALLERY, likedBy, likesOf, MAX_FOLLOWS, setFollow } from "./social";

function run(line: [number, number][], t0: number): RunPoint[] {
  const out: RunPoint[] = [];
  let t = t0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const d = Math.hypot((b[0] - a[0]) * 110540, (b[1] - a[1]) * 84400);
    const n = Math.max(1, Math.round(d / 9));
    for (let s = 0; s < n; s++, t += (d / n / 2.8) * 1000) {
      const k = out.length;
      out.push({ lat: a[0] + ((b[0] - a[0]) * s) / n + (Math.sin(k / 7 + t0 / 1.7e6) * 5) / 110540, lng: a[1] + ((b[1] - a[1]) * s) / n + (Math.cos(k / 9 + t0 / 2.3e6) * 5) / 84400, t });
    }
  }
  return out;
}

async function main() {
  const store = kv()!;
  const cookies = new Map<string, string>();
  const make = async (name: string) => {
    const u = await createUser(store, name);
    cookies.set(u.id, `pc_profile=${await startSession(store, u)}`);
    return u;
  };
  const say = async (u: User | null, body: unknown, origin = "http://localhost:3000") =>
    (await POST(new Request("http://local.test/api/social", { method: "POST", headers: { origin, ...(u ? { cookie: cookies.get(u.id)! } : {}) }, body: JSON.stringify(body) }))).status;
  const me = async (u: User) => (await ME(new Request("http://local.test/api/profile", { headers: { cookie: cookies.get(u.id)! } }))).json();

  const maya = await setShown(store, await make("Maya"), true);
  const sam = await make("Sam");
  const slug = maya.slug!;
  assert.strictEqual((await addRun(store, maya, "draw-gas", run(getRun("draw-gas")!.coords, Date.now() - 9e6)))?.status, "saved");
  const page = async () => (await publicProfile(store, slug))!;
  const id = (await page()).runs[0].id;
  assert.ok(/^[0-9a-f]{16}$/.test(id) && !JSON.stringify(await page()).includes(maya.id), "the profile's id stays private");
  const like = { do: "like", owner: slug, item: id, on: true };

  // who may like what
  assert.strictEqual(await say(null, like), 401);
  assert.strictEqual(await say(sam, like, "https://evil.com"), 403);
  assert.strictEqual(await say(maya, like), 400, "not your own run");
  assert.strictEqual(await say(sam, { ...like, item: "0".repeat(16) }), 400, "no such run");
  assert.strictEqual(await say(sam, { ...like, owner: "profile:user" }), 400);
  assert.strictEqual(await say(sam, like), 200);
  assert.strictEqual(await say(sam, like), 200);
  assert.deepStrictEqual([(await page()).runs[0].likes, (await page()).likes], [1, 1], "twice counts once");
  assert.ok(!JSON.stringify(await page()).includes("Sam"), "strangers see a number");
  const hers = await me(maya);
  assert.deepStrictEqual([hers.runs[0].likes, hers.runs[0].likedBy, hers.user.likes], [1, ["Sam"], 1], "she sees who");
  assert.strictEqual(await say(sam, { ...like, on: false }), 200);
  assert.strictEqual((await page()).likes, 0);
  await say(sam, like);

  // Gallery routes: ours, and a runner's once it is in
  assert.strictEqual(await say(sam, { do: "like", owner: GALLERY, item: "catalog-heart", on: true }), 200);
  assert.strictEqual(await say(sam, { do: "like", owner: GALLERY, item: "nope", on: true }), 400);
  await saveOwnRoute(store, maya, "job-0", "Square", [[40.72, -73.99], [40.73, -73.99], [40.73, -73.98], [40.72, -73.98], [40.72, -73.99]]);
  await sendToGallery(store, maya.id, (await listOwnRoutes(store, maya.id))[0]);
  const [entry] = await entriesOf(store, maya.id);
  const art = { do: "like", owner: GALLERY, item: entry.id, on: true };
  assert.strictEqual(await say(sam, art), 400, "still waiting");
  await decide(store, entry.id, entry.sent, true);
  assert.strictEqual(await say(maya, art), 400, "her own");
  assert.strictEqual(await say(sam, art), 200);
  assert.strictEqual((await page()).likes, 2, "the run and the route");

  // following
  assert.strictEqual(await say(maya, { do: "follow", slug, on: true }), 400, "yourself");
  assert.strictEqual(await say(sam, { do: "follow", slug: "0".repeat(16), on: true }), 400);
  assert.strictEqual(await say(sam, { do: "follow", slug, on: true }), 200);
  assert.strictEqual((await page()).followers, 1);
  assert.deepStrictEqual((await followingFeed(store, sam.id)).map((f) => [f.name, f.run.routeId, f.run.likes]), [["Maya", "draw-gas", 1]]);
  const [demo] = DEMO_RUNNERS;
  if (demo) {
    await say(sam, { do: "follow", slug: demo.slug, on: true });
    const feed = await followingFeed(store, sam.id);
    assert.ok(feed.length === 1 + demo.runs.length && feed.every((f, i) => !i || feed[i - 1].run.at >= f.run.at), "newest first");
    await say(sam, { do: "follow", slug: demo.slug, on: false });
  }
  // hidden or private: out of the feed at once
  const [{ key }] = await listRuns(store, maya.id);
  await setRunHidden(store, maya, key!, true);
  assert.deepStrictEqual(await followingFeed(store, sam.id), []);
  await setRunHidden(store, maya, key!, false);
  const now = await setShown(store, maya, false);
  assert.deepStrictEqual(await followingFeed(store, sam.id), []);
  await setShown(store, now, true);
  for (let i = 0; i < MAX_FOLLOWS; i++) await setFollow(store, sam.id, `x${i}`, true);
  assert.strictEqual(await setFollow(store, sam.id, "one-more", true), "full");

  // deleted: nothing of it stays, on either side
  const ann = await make("Ann");
  await say(ann, like);
  await say(ann, { do: "follow", slug, on: true });
  await deleteUser(store, sam);
  assert.deepStrictEqual([(await page()).likes, (await page()).followers], [1, 1], "Ann's are left");
  assert.strictEqual((await likesOf(store, GALLERY)).size, 0);
  await deleteUser(store, now);
  assert.deepStrictEqual([(await likedBy(store, ann.id)).size, (await followsOf(store, ann.id)).size, (await likesOf(store, slug)).size], [0, 0, 0]);
  console.log("social ok");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
