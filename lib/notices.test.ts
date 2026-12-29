import assert from "node:assert";
import { POST as OFF } from "../app/api/emails-off/route";
import { cityPicks, galleryRuns, LIKED_FROM } from "./galleryPicks";
import { cityOf, like, madeFeed, newestFirst } from "./feed";
import { decide, entriesOf, sendToGallery } from "./galleryStore";
import { kv } from "./kv";
import type { Mail } from "./mail";
import { monthName, nextMonth, openMonth } from "./monthName";
import { people, sendNotices, withNotify } from "./noticeMail";
import { note, pending } from "./notices";
import { decideMonths, latestWinner, winners } from "./pcrMonth";
import { createUser, deleteUser, getUser, publicProfile, runnersGallery, saveUser, setRunHidden, setShown, type User } from "./profiles";
import { GALLERY, likesOf, runId } from "./social";

async function main() {
  const store = kv()!;
  const make = async (name: string, email?: string, notify = true) => {
    const u = withNotify({ ...(await createUser(store, name)), email }, notify);
    await saveUser(store, u);
    return u;
  };
  const addRunTo = async (u: User, key: string, title: string) => {
    await store.hset(`profile:runs:${u.id}`, key, JSON.stringify({ key, routeId: "draw-gas", title, at: Date.parse("2027-01-05T15:00:00Z"), runM: 5000, seconds: 1800 }));
    return runId(u.id, key);
  };
  const outbox: Mail[] = [];
  const send = async (m: Mail) => (outbox.push(m), true);
  const liked = (u: User, owner: string, item: string, on = true) => like(store, u, owner, item, on);

  const maya = await setShown(store, await make("Maya", "maya@example.com"), true);
  const quiet = await setShown(store, await make("Quiet", "quiet@example.com", false), true);
  const fans = await Promise.all(["Sam", "Ann", "Evil.com", "Bo", "Cy", "Di"].map((n) => make(n)));
  const [sam, ann, evil] = fans;
  const gas = await addRunTo(maya, "a", "GAS");
  const quietRun = await addRunTo(quiet, "q", "Frog");

  assert.strictEqual(sam.notify, false, "no email, no emails");
  // nothing for someone who did not ask, nothing for a like that was taken back
  await liked(sam, quiet.slug!, quietRun);
  await liked(sam, maya.slug!, gas);
  await liked(sam, maya.slug!, gas, false);
  assert.deepStrictEqual(await sendNotices(store, send), { sent: 0, failed: 0 });

  await liked(sam, maya.slug!, gas);
  await liked(ann, maya.slug!, gas);
  // refused by the mail company: kept
  assert.deepStrictEqual(await sendNotices(store, async () => false), { sent: 0, failed: 1 });
  assert.strictEqual((await pending(store, maya.id)).length, 2);
  assert.deepStrictEqual(await sendNotices(store, send), { sent: 1, failed: 0 });
  assert.strictEqual(outbox[0].to, "maya@example.com");
  assert.ok(/^(Sam, Ann|Ann, Sam|Sam and Ann|Ann and Sam) liked your run of GAS$/.test(outbox[0].subject), outbox[0].subject);
  assert.ok(!outbox[0].html.includes("undefined") && outbox[0].headers?.["List-Unsubscribe"].includes(maya.noticeKey!));

  // one a day, and the same like is not news twice
  await liked(sam, maya.slug!, gas, false);
  await liked(sam, maya.slug!, gas);
  assert.strictEqual((await pending(store, maya.id)).length, 0);
  await liked(evil, maya.slug!, gas);
  assert.strictEqual((await sendNotices(store, send)).sent, 0, "already had one today");
  await store.del(`notice:last:${maya.id}`);
  await sendNotices(store, send);
  assert.strictEqual(outbox[1].subject, "Someone liked your run of GAS", "a name that is a web address stays out");
  assert.deepStrictEqual([people(["Sam"]), people(["Sam", "Ann"]), people(["Sam", "Ann", "Bo"]), people(["Someone", "Sam"]), people(["Someone", "Someone"])], ["Sam", "Sam and Ann", "Sam, Ann and 1 other", "Sam and 1 other", "2 people"]);

  // a route in the Gallery: liked, and run by someone whose page is private
  const line: [number, number][] = [[41.88, -87.63], [41.89, -87.63], [41.89, -87.62]];
  await sendToGallery(store, maya.id, { id: "own-1", title: "Bean", km: 2, points: line });
  const [entry] = await entriesOf(store, maya.id);
  await decide(store, entry.id, entry.sent, true);
  await liked(ann, GALLERY, entry.id);
  await note(store, await getUser(store, maya.id), { kind: "ran", item: entry.id, what: "Bean", who: sam.id });
  await store.del(`notice:last:${maya.id}`);
  await sendNotices(store, send);
  assert.strictEqual(outbox[2].subject, "Someone ran Bean, the route you made, and more");
  assert.ok(outbox[2].text!.includes("Ann liked your route Bean."));

  // in the feed, in its city
  const routes = await runnersGallery(store);
  const news = madeFeed(routes, await likesOf(store, GALLERY), []);
  assert.deepStrictEqual(news.map((n) => [n.name, n.slug, n.run.title, n.run.likes, n.made, cityOf(n.run)]), [["Maya", maya.slug, "Bean", 1, true, "chicago"]]);
  assert.strictEqual(cityOf({ routeId: "draw-gas" }), "nyc");
  assert.strictEqual(newestFirst([...news, { ...news[0], run: { ...news[0].run, at: Date.now() + 1e6, title: "Later" } }], 1)[0].run.title, "Later");

  // a city's favourites only once there are some
  const some = cityPicks(galleryRuns(routes, await likesOf(store, GALLERY)), "chicago");
  assert.deepStrictEqual([some.liked, some.runs.length, some.runs[0].title], [false, 3, "Bean"]);
  const fake = new Map([[entry.id, Array.from({ length: LIKED_FROM }, () => "x")]]);
  const top = cityPicks(galleryRuns(routes, fake), "chicago");
  assert.deepStrictEqual([top.liked, top.runs.map((r) => r.title)], [true, ["Bean"]]);
  assert.ok(cityPicks(galleryRuns(routes, fake), "sf").liked === false);

  // the month: only likes given in it, five at least, and it is decided once
  assert.deepStrictEqual([nextMonth("2027-12"), monthName("2027-01"), openMonth(Date.parse("2026-12-29T12:00:00Z")), openMonth(Date.parse("2027-02-01T03:00:00Z")), openMonth(Date.parse("2027-02-01T06:00:00Z"))], ["2028-01", "January 2027", "2027-01", "2027-01", "2027-02"]);
  const FEB = Date.parse("2027-02-01T22:00:00Z");
  const at = (day: string) => String(Date.parse(`${day}T15:00:00Z`));
  const likeOn = (slug: string, run: string, who: string, day: string) => store.hset(`social:likes:${slug}`, `${run}:${who}`, at(day));
  const heart = await addRunTo(maya, "b", "Heart");
  assert.deepStrictEqual(await decideMonths(store, Date.parse("2027-01-31T22:00:00Z")), [], "not over yet");
  for (const f of fans) await likeOn(maya.slug!, gas, f.id, "2026-12-30");
  for (const f of fans.slice(0, 5)) await likeOn(maya.slug!, heart, f.id, "2027-01-20");
  for (const f of fans.slice(0, 5)) await likeOn(quiet.slug!, quietRun, f.id, "2027-01-10");
  assert.deepStrictEqual(await decideMonths(store, FEB), [{ month: "2027-01", slug: quiet.slug, run: quietRun, likes: 5 }], "as many likes: the first one there");
  assert.deepStrictEqual(await decideMonths(store, FEB), []);
  assert.deepStrictEqual([(await latestWinner(store))?.person.name, (await publicProfile(store, quiet.slug!))?.months], ["Quiet", ["2027-01"]]);
  // the next month: nobody has five, then a winner who hears about it
  assert.deepStrictEqual(await decideMonths(store, Date.parse("2027-03-01T22:00:00Z")), [{ month: "2027-02" }]);
  for (const f of fans) await likeOn(quiet.slug!, quietRun, f.id, "2027-03-10");
  for (const f of fans.slice(0, 5)) await likeOn(maya.slug!, heart, f.id, "2027-03-11");
  assert.strictEqual((await decideMonths(store, Date.parse("2027-04-01T22:00:00Z")))[0].run, heart, "a run wins once");
  await store.del(`notice:last:${maya.id}`);
  await sendNotices(store, send);
  assert.strictEqual(outbox[3].subject, "Your run of Heart is PCR of the month! The badge is on your profile");
  // hidden since: not shown on Community
  await setRunHidden(store, maya, "b", true);
  assert.strictEqual(await latestWinner(store), null);

  // the link in the mail
  const off = (u: string, k: string) => OFF(new Request(`http://local.test/api/emails-off?u=${u}&k=${k}`, { method: "POST" })).then((r) => r.headers.get("location"));
  assert.strictEqual(await off(maya.id, "0".repeat(32)), "/emails-off?wrong=1");
  assert.strictEqual(await off("nobody", maya.noticeKey!), "/emails-off?wrong=1");
  assert.strictEqual((await getUser(store, maya.id))?.notify, true);
  assert.strictEqual(await off(maya.id, maya.noticeKey!), "/emails-off?done=1");
  assert.strictEqual((await getUser(store, maya.id))?.notify, false);

  // a deleted profile leaves nothing behind
  await deleteUser(store, (await getUser(store, quiet.id))!);
  assert.deepStrictEqual((await winners(store)).find((w) => w.month === "2027-01"), { month: "2027-01" });
  console.log("notices ok");
}
void main();
