import assert from "node:assert";
import { POST as owner } from "../app/api/gallery/route";
import { POST as send } from "../app/api/sponsors/route";
import { ownerKey } from "./galleryStore";
import { kv } from "./kv";
import { cleanLogo, cleanWebsite, listRequests, MAX_LOGO } from "./logoRequests";
import { createUser, startSession } from "./profiles";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const good = { company: " Acme \n Shoes ", website: "acme.com", name: "Jo", email: "Jo@Acme.com", offer: "10% off", logo: PNG };
const post = async (to: typeof send, body: unknown, headers: Record<string, string> = {}) => {
  const r = await to(new Request("http://localhost:3000/api/x", { method: "POST", headers: { origin: "http://localhost:3000", ...headers }, body: JSON.stringify(body) }));
  return { status: r.status, body: (await r.json()) as Record<string, unknown> & { requests?: { id: string; company: string }[] } };
};

async function main() {
  process.env.DRAW_WORKER_SECRET = "helper";
  assert.strictEqual(cleanWebsite("acme.com"), "https://acme.com/");
  assert.strictEqual(cleanWebsite("http://shop.acme.co.uk/x"), "http://shop.acme.co.uk/x");
  for (const bad of ["", "acme", "javascript:alert(1)", "https://a@b.com", "two words.com", 5]) assert.strictEqual(cleanWebsite(bad), null, String(bad));
  assert.strictEqual(cleanLogo(PNG), PNG);
  for (const bad of ["data:image/svg+xml;base64,PHN2Zz4=", "data:image/png;base64,PHN2Zz4=", PNG + "A".repeat(MAX_LOGO)]) assert.strictEqual(cleanLogo(bad), null);

  // the form
  assert.strictEqual((await post(send, good, { origin: "https://elsewhere.com" })).status, 403);
  for (const k of ["company", "website", "name", "email", "offer"]) assert.strictEqual((await post(send, { ...good, [k]: "" })).status, 400, k);
  assert.strictEqual((await post(send, good)).status, 200);
  const store = kv()!;
  const [kept] = await listRequests(store);
  assert.deepStrictEqual([kept.company, kept.website, kept.email, kept.hasLogo], ["Acme Shoes", "https://acme.com/", "jo@acme.com", true]);

  // who may read them: the private key, or the one profile that was tied to it
  const [ralph, sam] = [await createUser(store, "Ralph"), await createUser(store, "Sam")];
  const as = async (u: typeof ralph) => ({ cookie: `pc_profile=${await startSession(store, u)}` });
  const [his, other] = [await as(ralph), await as(sam)];
  const key = { authorization: `Bearer ${ownerKey()}` };
  assert.strictEqual((await post(owner, { do: "list" }, his)).status, 401, "not tied yet");
  assert.strictEqual((await post(owner, { do: "mine" }, his)).status, 401, "the cookie alone cannot claim it");
  assert.strictEqual((await post(owner, { do: "mine" }, key)).status, 401, "nor the key without a profile");
  assert.strictEqual((await post(owner, { do: "mine" }, { ...his, ...key })).status, 200);
  assert.strictEqual((await post(owner, { do: "list" }, other)).status, 401);
  assert.strictEqual((await post(owner, { do: "list" }, { ...his, origin: "https://elsewhere.com" })).status, 401, "only from our own pages");
  const { requests } = (await post(owner, { do: "list" }, his)).body;
  assert.deepStrictEqual(requests!.map((r) => r.company), ["Acme Shoes"]);
  assert.strictEqual((await post(owner, { do: "logo", id: kept.id }, his)).body.logo, PNG);
  assert.strictEqual((await post(owner, { do: "logo", id: kept.id }, other)).status, 401);
  assert.strictEqual((await post(owner, { do: "remove-request", id: kept.id }, other)).status, 401);
  assert.strictEqual((await post(owner, { do: "remove-request", id: kept.id }, his)).status, 200);
  assert.deepStrictEqual(await listRequests(store), []);

  // one address cannot flood it
  const codes = [];
  for (let i = 0; i < 12; i++) codes.push((await post(send, good)).status);
  assert.ok(codes.includes(429));
  console.log("logoRequests ok");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
