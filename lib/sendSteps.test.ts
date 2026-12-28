import assert from "node:assert";
import { afterSaving, APP_NAME, deviceOf, SEND_APPS, sendPlan, type Device } from "./sendSteps";

const DEVICES: Device[] = ["computer", "android", "iphone"];
for (const app of SEND_APPS) {
  assert.ok(APP_NAME[app]);
  for (const device of DEVICES) {
    const plan = sendPlan(app, device);
    assert.ok(plan.steps.length >= 1, `${app} on ${device} says what to do`);
    // never sent to the device they are already holding
    if (plan.file === null) {
      const here = { computer: ["computer"], android: ["phone", "Android phone"], iphone: ["phone", "iPhone"] }[device];
      assert.ok(!here.includes(plan.go), `${app} on ${device}`);
    }
  }
}
// strava.com on a phone opens the app and goes nowhere (Ralph, Dec 27)
for (const phone of ["android", "iphone"] as const) assert.strictEqual(sendPlan("strava", phone).file, null);
assert.ok(sendPlan("strava", "computer").steps.join(" ").includes("paid plan"));
assert.strictEqual(sendPlan("garmin", "computer").file, "tcx", "the course file carries the turn alerts");
assert.strictEqual(sendPlan("garmin", "android").file, "gpx");

assert.deepStrictEqual(DEVICES.map((d) => sendPlan("apple", d).file), [null, null, "gpx"], "an Apple Watch goes with an iPhone");
assert.deepStrictEqual(DEVICES.map((d) => sendPlan("samsung", d).file), [null, "gpx", null], "a Galaxy Watch goes with an Android phone");
assert.ok(afterSaving("apple", "iphone")![0].includes("WorkOutDoors"));
assert.ok(afterSaving("garmin", "android")![0].includes("Garmin Connect"), "a saved file is never the last word on a phone");
for (const app of SEND_APPS) {
  assert.ok(afterSaving(app, "android")?.length && afterSaving(app, "iphone")?.length);
  assert.strictEqual(afterSaving(app, "computer"), null);
}

assert.strictEqual(deviceOf("Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/141 Mobile", true), "android");
assert.strictEqual(deviceOf("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)", true), "iphone");
assert.strictEqual(deviceOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", true), "iphone", "an iPad");
assert.strictEqual(deviceOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", false), "computer");
assert.strictEqual(deviceOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", true), "computer", "a touch laptop");
console.log("sendSteps.test.ts OK");
