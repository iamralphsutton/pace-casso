import assert from "node:assert";
import { rmSync } from "node:fs";
import path from "node:path";

// a stand-in key and secret for the local job files
process.env.ROUTE_JOB_SECRET ??= "test";
process.env.DRAW_WORKER_SECRET = "city-test";

/** a picture for Chicago only goes to a helper that has Chicago's streets (Dec 29): an older one would draw it in New York */
async function main() {
  const { POST, GET: LOOK } = await import("../app/api/draw-job/route");
  const { GET, POST: DONE } = await import("../app/api/draw-job/worker/route");
  const { dequeue, loadDrawJob, queuedIds } = await import("./drawJob");
  const { helperCities } = await import("./helperSeen");
  const { CITIES, CITY_IDS } = await import("./cities");
  assert.deepStrictEqual(await queuedIds(), [], "nothing waiting here before the test");
  const made: string[] = [];
  const send = async (extra: object) => {
    const res = await POST(
      new Request("http://localhost:3000/api/draw-job", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost:3000", host: "localhost:3000", "x-forwarded-for": "9.9.9.7" },
        body: JSON.stringify({ imageBase64: "data:image/png;base64," + "A".repeat(200), ...extra }),
      }),
    );
    const { jobId } = (await res.json()) as { jobId: string };
    assert.ok(jobId, String(res.status));
    made.push(jobId);
    return jobId;
  };
  const ask = async (cities?: string) => {
    const res = await GET(new Request("http://localhost:3000/api/draw-job/worker", { headers: { authorization: "Bearer city-test", ...(cities ? { "x-cities": cities } : {}) } }));
    return ((await res.json()) as { job: { id: string; city: string } | null }).job;
  };
  try {
    const chicago = await send({ mode: "lineart", city: "chicago" });
    assert.strictEqual(await ask(), null, "an older helper is not given it");
    assert.deepStrictEqual(await helperCities(), ["nyc"], "and the page does not offer it");
    assert.strictEqual(await ask("nyc,sf"), null);
    const got = await ask("nyc,chicago,sf,dc");
    assert.deepStrictEqual([got?.id, got?.city], [chicago, "chicago"]);
    assert.deepStrictEqual(await helperCities(), ["nyc", "chicago", "sf", "dc"]);
    await dequeue(chicago);

    const home = await send({ mode: "lineart", city: "atlantis" });
    assert.strictEqual((await loadDrawJob(home))?.city, undefined, "a place we do not know is New York, as before");
    const old = await ask();
    assert.deepStrictEqual([old?.id, old?.city], [home, "nyc"]);
    await dequeue(home);
    // and the finished routes make it back to the page, in every city: the site used to
    // drop every point outside New York, so each Chicago picture ended as "No route this time"
    for (const c of CITY_IDS) {
      const id = await send({ mode: "lineart", city: c });
      const [a, b] = CITIES[c].center;
      const points = [[a, b], [a + 0.12, b], [a, b + 0.12], [34.05, -118.24]];
      await DONE(new Request("http://localhost:3000/api/draw-job/worker", { method: "POST", headers: { authorization: "Bearer city-test" }, body: JSON.stringify({ id, routes: [{ km: 8, points }] }) }));
      const page = (await (await LOOK(new Request(`http://localhost:3000/api/draw-job?id=${id}`))).json()) as { status: string; routes: { points: number[][] }[] };
      assert.strictEqual(page.status, "done", c);
      assert.deepStrictEqual(page.routes[0].points.length, 3, "a point in none of our cities is still dropped");
    }
    // the line drawing itself needs no streets: any helper can make it
    assert.strictEqual((await loadDrawJob(await send({ mode: "sketch", city: "chicago" })))?.city, undefined);
  } finally {
    for (const id of made) {
      await dequeue(id);
      rmSync(path.join(process.cwd(), ".route-jobs", `${id}.bin`), { force: true });
    }
  }
  console.log("drawJobCity ok");
}
void main().catch((e) => {
  console.error(e);
  process.exit(1);
});
