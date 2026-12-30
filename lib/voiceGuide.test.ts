import assert from "node:assert";
import { makeGuide, startState, step, headingWord, type Fix, type Say } from "./voiceGuide";
import { circleStops, dropSideTrips, findLoop, loopCost } from "./testLoop";
import { haversineMeters } from "./haversine";
import { alongMeters, type LatLng } from "./turnCues";

const O: LatLng = [26.119, -80.137];
const kx = 111320 * Math.cos((O[0] * Math.PI) / 180);
const at = (x: number, y: number): LatLng => [O[0] + y / 110540, O[1] + x / kx];

/** a runner at 3 m/s with GPS that wanders by up to `noise` metres */
function run(line: LatLng[], streets: (string | null)[], noise = 0, gap?: [number, number]) {
  const g = makeGuide(line, streets);
  let s = startState();
  const said: (Say & { m: number })[] = [];
  const d = alongMeters(line);
  for (let m = 0; m <= g.total; m += 3) {
    if (gap && m > gap[0] && m < gap[1]) continue;
    let i = 0;
    while (i < line.length - 2 && d[i + 1] < m) i++;
    const t = (m - d[i]) / (d[i + 1] - d[i]);
    const fix: Fix = {
      lat: line[i][0] + t * (line[i + 1][0] - line[i][0]) + (Math.sin(m) * noise) / 110540,
      lng: line[i][1] + t * (line[i + 1][1] - line[i][1]) + (Math.cos(m * 1.7) * noise) / kx,
      accuracy: 8,
      at: (m / 3) * 1000,
    };
    const r = step(g, s, fix);
    s = r.state;
    said.push(...r.say.map((x) => ({ ...x, m })));
  }
  return { g, s, said };
}

const square = [at(0, 0), at(0, 200), at(200, 200), at(200, 0), at(0, 0)];
const names = ["Oak Street", "Bay Drive", null];

for (const noise of [0, 12]) {
  const { said, s } = run(square, names, noise);
  assert.deepEqual(said.map((x) => x.kind), ["soon", "now", "soon", "now", "soon", "now", "finish"], `noise ${noise}`);
  assert.equal(said[0].text, "In 200 feet, turn right onto Oak Street.");
  assert.equal(said[1].text, "Turn right now onto Oak Street.");
  assert.equal(said[5].text, "Turn right now.");
  assert.ok(s.done);
}

// the start is also the finish: standing there must not end the run
{
  const g = makeGuide(square, names);
  let s = startState();
  for (let i = 0; i < 20; i++) s = step(g, s, { lat: O[0], lng: O[1], accuracy: 5, at: i * 1000 }).state;
  assert.ok(!s.done && s.atM < 5);
}

// out and back on one street, then on: every turn once, in order
{
  const spur = [at(0, 0), at(0, 200), at(150, 200), at(0, 200), at(0, 400), at(200, 400)];
  const { said, s } = run(spur, []);
  assert.deepEqual(said.filter((x) => x.kind === "now").map((x) => x.cue), [0, 1, 2, 3]);
  assert.ok(s.done);
}

// a phone call in the middle: found again, and the turns after it are told
{
  const { said, s } = run(square, names, 0, [150, 330]);
  assert.ok(said.some((x) => x.kind === "now" && x.cue === 1));
  assert.ok(s.done);
}

// off the route, once, and back
{
  const g = makeGuide(square, names);
  let s = startState();
  const said: Say[] = [];
  const go = (x: number, y: number, t: number) => {
    const [lat, lng] = at(x, y);
    const r = step(g, s, { lat, lng, accuracy: 8, at: t * 1000 });
    s = r.state;
    said.push(...r.say);
  };
  for (let t = 0; t < 20; t++) go(0, t * 3, t);
  for (let t = 20; t < 50; t++) go(-(t - 20) * 3, 60, t);
  for (let t = 50; t < 80; t++) go(-(79 - t) * 3, 60, t);
  assert.deepEqual(said.map((x) => x.kind), ["off", "back"]);
}

// a vague fix is not used
{
  const g = makeGuide(square, names);
  const s = startState();
  assert.equal(step(g, s, { lat: 0, lng: 0, accuracy: 500, at: 0 }).state, s);
}

assert.equal(headingWord(square), "north");
assert.equal(headingWord([at(0, 0), at(-100, 0)]), "west");

// loops
{
  const stops = circleStops(O, 90, 150);
  assert.ok(haversineMeters(stops[0], stops[4]) < 0.01);
  assert.ok(Math.abs(haversineMeters(stops[0], stops[2]) - 300) < 3);
  assert.equal(dropSideTrips([at(0, 0), at(0, 100), at(50, 100), at(80, 100), at(50, 100), at(0, 100), at(0, 200)]).length, 3);
  assert.equal(loopCost([at(0, 0), at(0, 10)]), Infinity);
  assert.ok(loopCost(square) < 1);
}

void (async () => {
  const good = { routes: [{ geometry: { coordinates: square.map(([a, b]) => [b, a]) } }] };
  let n = 0;
  const loop = await findLoop(O, async () => {
    if (n++ % 2) throw new Error("no");
    return good;
  });
  assert.ok(loop && Math.abs(loop.meters - 800) < 5);
  assert.equal(await findLoop(O, async () => ({ routes: [] })), null);
  await assert.rejects(findLoop(O, async () => Promise.reject(new Error("offline"))));
  console.log("voiceGuide + testLoop ok");
})();
