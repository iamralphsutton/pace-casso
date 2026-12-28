import type { RouteFileKind } from "./routeFile";

/**
 * How a route gets onto each watch or app, from the device in the person's
 * hand (Dec 27). Checked that day:
 * - Strava takes a GPX as a route on its website only, and routes need the
 *   paid plan (support.strava.com, Sept 2026). In a phone's browser its links
 *   open the app instead (Ralph's own test), so phones are sent to a computer.
 * - Garmin Connect on Android imports a GPX opened with it (Garmin forum
 *   users). Nothing confirms that for iPhone, so those go by computer too.
 * - Chrome on Android shares no GPX, TCX or FIT from any website (a fixed list
 *   in Chromium's ShareServiceImpl.java), so there the file is saved and
 *   `afterSaving` says what to tap (Ralph, Dec 27: "it just downloaded the file").
 * - Apple Watch: nothing found (Dec 28) says Apple's Workout app takes a GPX.
 *   WorkOutDoors ($8.99 once) does, says its App Store page; TrackGuide too, but that one is for walks.
 * - Samsung: a GPX goes in through Samsung Health, and onto the Galaxy Watch5
 *   Pro and Watch Ultra only (samsung.com/us/support/answer/ANS10003407, Dec 28).
 * - COROS and Suunto take a GPX on the phone (their support pages).
 */
export const SEND_APPS = ["garmin", "apple", "samsung", "strava", "coros", "suunto", "other"] as const;
export type SendApp = (typeof SEND_APPS)[number];
export type Device = "computer" | "android" | "iphone";

export const APP_NAME: Record<SendApp, string> = {
  garmin: "Garmin",
  apple: "Apple Watch",
  samsung: "Samsung",
  strava: "Strava",
  coros: "COROS",
  suunto: "Suunto",
  other: "Something else",
};

/** file: what to download here; null = this app needs the other device (`go`) */
export type SendPlan = { file: RouteFileKind; steps: string[] } | { file: null; go: "computer" | "phone" | "iPhone" | "Android phone"; steps: string[] };

export function sendPlan(app: SendApp, device: Device): SendPlan {
  const phone = device !== "computer";
  switch (app) {
    case "garmin":
      if (device === "android") return { file: "gpx", steps: ["Get the file.", "Open it with Garmin Connect.", "Save it, then send it to your watch."] };
      if (device === "iphone") return { file: null, go: "computer", steps: ["Garmin is easiest from a computer. Open this page there and pick Garmin."] };
      return { file: "tcx", steps: ["Get the file.", "On connect.garmin.com: Training, Courses, Import.", "Send it to your watch."] };
    case "apple":
      if (device !== "iphone") return { file: null, go: "iPhone", steps: ["This one works from your iPhone. Open this page there and pick Apple Watch."] };
      return {
        file: "gpx",
        steps: ["The watch's own Workout app doesn't load routes. Get WorkOutDoors from the App Store. It's about $9, once.", "Get the file.", "Open it with WorkOutDoors and send it to your watch."],
      };
    case "samsung":
      if (device !== "android") return { file: null, go: "Android phone", steps: ["This one works from your Android phone. Open this page there and pick Samsung."] };
      return {
        file: "gpx",
        steps: [
          "Get the file.",
          "In Samsung Health, open Exercise and pick a workout. Tap Route target, Select route, Import GPX files.",
          "On a Watch Ultra or Watch5 Pro: pick a workout, then Settings, Route. Samsung says other Galaxy watches can't show routes, so follow it on your phone.",
        ],
      };
    case "strava":
      if (phone) return { file: null, go: "computer", steps: ["Strava only takes routes on its website, and only on the paid plan.", "Open this page on a computer and pick Strava."] };
      return { file: "gpx", steps: ["Get the file.", "On strava.com: Dashboard, My Routes, Create New Route, then the upload button.", "Save it. It shows up in the app. Strava only does routes on the paid plan."] };
    case "coros":
      if (!phone) return { file: null, go: "phone", steps: ["COROS works from your phone. Open this page there and pick COROS."] };
      return { file: "gpx", steps: ["Get the file.", "Open it with the COROS app and tap Save.", "Sync it to your watch."] };
    case "suunto":
      if (!phone) return { file: null, go: "phone", steps: ["Suunto works from your phone. Open this page there and pick Suunto."] };
      return { file: "gpx", steps: ["Get the file.", "In the Suunto app, open the map, tap + and pick Import route.", "Choose the file, save it, and sync your watch."] };
    case "other":
      return { file: "gpx", steps: ["Get the file.", "Open it with your running app. Most of them take GPX."] };
  }
}

/** what to do once the file is on the phone; null on a computer, where the steps say it */
export function afterSaving(app: SendApp, device: Device): string[] | null {
  if (device === "computer") return null;
  if (app === "suunto") return ["It's on your phone. Now open the Suunto app and import it from the map."];
  if (app === "samsung") return ["It's on your phone. Now open Samsung Health and import it."];
  const pick = app === "apple" ? "WorkOutDoors" : app === "garmin" ? "Garmin Connect" : app === "coros" ? "the COROS app" : "your running app";
  if (device === "iphone") return [`It's in your Files app. Tap it, hit share and pick ${pick}.`];
  return [`It's on your phone. Tap Open in the download message, then pick ${pick}.`, "Message gone? Swipe down from the top of your screen and tap the file there."];
}

/** which steps to show; an iPad says it is a Mac, so touch decides */
export function deviceOf(userAgent: string, touch: boolean): Device {
  if (/android/i.test(userAgent)) return "android";
  if (/iphone|ipad|ipod/i.test(userAgent) || (touch && /macintosh/i.test(userAgent))) return "iphone";
  return "computer";
}
