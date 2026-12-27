import assert from "node:assert";
import { namedTurns } from "./namedTurns";
import type { LatLng } from "./turnCues";

const KX = 111320 * Math.cos((40.7 * Math.PI) / 180);
const at = (x: number, y: number): LatLng => [40.7 + y / 110540, -74 + x / KX];
const cue = (x: number, y: number, instruction: string) => ({ lat: at(x, y)[0], lng: at(x, y)[1], instruction, street: null });
// east, left (north) at 200, right (east) 200 m on
const line = [at(0, 0), at(200, 0), at(200, 200), at(400, 200)];
const said = (cues: ReturnType<typeof cue>[]) => namedTurns(line, cues).map((c) => c.instruction);

// no map service: the turns are still there
assert.deepStrictEqual(said([]), ["Turn left", "Turn right"]);
// named where it agrees; "Continue" and far-off cues add nothing
assert.deepStrictEqual(
  said([cue(100, 0, "Continue on Main Street."), cue(205, 5, "Turn left onto Oak Avenue."), cue(300, 200, "Turn right onto Elm Street")]),
  ["Turn left onto Oak Avenue", "Turn right"],
);
// the other way, or a side trip, is not this turn
assert.deepStrictEqual(
  said([cue(200, 0, "Turn right onto Oak Avenue"), cue(200, 200, "Turn right onto Elm Street (short out-and-back, then return to Oak Avenue).")]),
  ["Turn left", "Turn right"],
);
// the nearest name wins
assert.strictEqual(said([cue(220, 0, "Turn left onto Far Street"), cue(202, 0, "Turn left onto Near Street")])[0], "Turn left onto Near Street");
console.log("namedTurns.test.ts OK");
