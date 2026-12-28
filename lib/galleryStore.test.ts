import assert from "node:assert";
import { POST } from "../app/api/gallery/route";
import { runLink } from "./allRuns";
import { decide, entriesOf, isOwner, MAX_WAITING, ownerKey, sendToGallery } from "./galleryStore";
import { kv } from "./kv";
import { addRun, createUser, deleteUser, galleryStatus, listOwnRoutes, listRuns, publicProfile, removeOwnRoute, runnersGallery, saveOwnRoute, setRouteHidden, setShown, type User } from "./profiles";
import type { RunPoint } from "./runCheck";
import type { LatLng } from "./turnCues";

const square = (d = 0): LatLng[] => [[40.72 + d, -73.99], [40.73 + d, -73.99], [40.73 + d, -73.98], [40.72 + d, -73.98], [40.72 + d, -73.99]];
/** 2.8 m/s with a few metres of GPS wander, as in profiles.test.ts */
function run(line: LatLng[], t0: number): RunPoint[] {
  const out: RunPoint[] = [];
  let t = t0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const d = Math.hypot((b[0] - a[0]) * 110540, (b[1] - a[1]) * 84400);
    const n = Math.round(d / 9);
    for (let s = 0; s < n; s++, t += (d / n / 2.8) * 1000) {
      const k = out.length;
      out.push({ lat: a[0] + ((b[0] - a[0]) * s) / n + (Math.sin(k / 7 + t0 / 1.7e6) * 5) / 110540, lng: a[1] + ((b[1] - a[1]) * s) / n + (Math.cos(k / 9 + t0 / 2.3e6) * 5) / 84400, t });
    }
  }
  return out;
}

async function main() {
  process.env.DRAW_WORKER_SECRET = "";
  assert.strictEqual(ownerKey(), null);
  const as = (key: string) => new Request("http://local.test/api/gallery", { headers: { authorization: `Bearer ${key}` } });
  assert.ok(!isOwner(as("")), "no secret on the server: nobody is in");
  process.env.DRAW_WORKER_SECRET = "helper";
  const key = ownerKey()!;
  assert.ok(isOwner(as(key)) && !isOwner(as("helper")) && !isOwner(as("0".repeat(64))));
  const ralph = async (body: unknown, k = key) => {
    const r = await POST(new Request("http://local.test/api/gallery", { method: "POST", headers: { authorization: `Bearer ${k}` }, body: JSON.stringify(body) }));
    return { status: r.status, routes: ((await r.json()) as { routes?: { id: string; sent: number; status: string; by: string }[] }).routes ?? [] };
  };
  assert.strictEqual((await ralph({ do: "list" }, "nope")).status, 401);

  const store = kv()!;
  const maya: User = await setShown(store, await createUser(store, "Maya"), true);
  const sam = await createUser(store, "Sam");
  await saveOwnRoute(store, maya, "job-0", "My square", square());
  const mine = async () => (await listOwnRoutes(store, maya.id))[0];
  const page = async () => (await publicProfile(store, maya.slug!))!;
  const status = async () => (await galleryStatus(store, maya.id, await listOwnRoutes(store, maya.id)))[(await mine()).id];

  // on their own page from the start; not in the Gallery
  assert.deepStrictEqual((await page()).routes!.map((r) => [r.title, r.galleryId]), [["My square", undefined]]);
  assert.strictEqual(await sendToGallery(store, maya.id, await mine()), "sent");
  assert.strictEqual(await sendToGallery(store, maya.id, await mine()), "already");
  assert.strictEqual(await status(), "waiting");
  assert.deepStrictEqual(await runnersGallery(store), [], "nothing before a yes");
  const waiting = (await ralph({ do: "list" })).routes[0];
  assert.deepStrictEqual([waiting.by, waiting.status], ["Maya", "waiting"]);
  assert.strictEqual(await addRun(store, sam, waiting.id, run(square(), Date.now() - 9e6)), null, "not a Gallery route yet");

  // no: still on their page; the same one cannot come back, a changed one can
  assert.strictEqual((await ralph({ do: "no", id: waiting.id, sent: waiting.sent })).status, 200);
  assert.strictEqual(await status(), "no");
  assert.strictEqual((await page()).routes!.length, 1, "approved or not");
  assert.strictEqual((await page()).art, 0);
  assert.strictEqual(await sendToGallery(store, maya.id, await mine()), "no");
  await saveOwnRoute(store, maya, "job-0", "My better square", square(0.001));
  assert.strictEqual(await status(), undefined, "a changed route can be sent");
  assert.strictEqual(await sendToGallery(store, maya.id, await mine(), waiting.sent + 5), "sent");
  assert.strictEqual((await ralph({ do: "yes", id: waiting.id, sent: waiting.sent })).status, 409, "not the version he saw");
  const again = (await ralph({ do: "list" })).routes[0];
  assert.strictEqual((await ralph({ do: "yes", id: again.id, sent: again.sent })).status, 200);

  // yes: in the Gallery, for everyone to run; changing their own copy changes nothing there
  await saveOwnRoute(store, maya, "job-0", "Something rude", square(0.002));
  const [card] = await runnersGallery(store);
  assert.deepStrictEqual([card.title, card.by?.name, card.by?.slug, card.coords[0]], ["My better square", "Maya", maya.slug, [40.721, -73.99]]);
  assert.deepStrictEqual(await runnersGallery(store, 60, maya.id), []);
  assert.strictEqual(runLink(card.id), `/gallery#${card.id}`);
  assert.deepStrictEqual([(await page()).art, (await page()).routes![0].galleryId], [1, card.id]);
  const his = await addRun(store, sam, card.id, run(card.coords, Date.now() - 9e6));
  assert.strictEqual(his?.status, "saved", JSON.stringify(his?.check));
  const [ran] = await listRuns(store, sam.id);
  assert.ok(ran.title === "My better square" && ran.line!.length === 5);
  // the maker's own run counts once, whichever way they pick the route
  await saveOwnRoute(store, maya, "job-0", "My better square", square(0.001));
  const r = run(square(0.001), Date.now() - 5e7);
  assert.strictEqual((await addRun(store, maya, card.id, r))?.status, "saved");
  assert.strictEqual((await addRun(store, maya, (await mine()).id, r))?.status, "already");

  // hidden from the page, also after saving it again
  assert.ok(await setRouteHidden(store, maya, (await mine()).id, true));
  await saveOwnRoute(store, maya, "job-0", "My better square", square(0.001));
  assert.strictEqual((await page()).routes!.length, 0);
  assert.ok(!(await setRouteHidden(store, sam, (await mine()).id, true)), "not someone else's");

  // removed, or the profile deleted: out of the Gallery
  await removeOwnRoute(store, maya, (await mine()).id);
  assert.deepStrictEqual(await runnersGallery(store), []);
  for (let i = 1; i <= MAX_WAITING + 1; i++) await saveOwnRoute(store, maya, `job-${i}`, `Route ${i}`, square(i / 500));
  const sent = [];
  for (const o of await listOwnRoutes(store, maya.id)) sent.push(await sendToGallery(store, maya.id, o));
  assert.deepStrictEqual(sent, [...Array(MAX_WAITING).fill("sent"), "full"]);
  const [first] = await entriesOf(store, maya.id);
  assert.ok(await decide(store, first.id, first.sent, true));
  await deleteUser(store, maya);
  assert.deepStrictEqual([await entriesOf(store, maya.id), await runnersGallery(store)], [[], []]);
  console.log("galleryStore ok");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
