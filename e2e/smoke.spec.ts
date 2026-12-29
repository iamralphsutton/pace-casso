import { expect, test, type Page, type Route } from "@playwright/test";

function distanceMeters(coords: [number, number][]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    const [lat1, lng1] = coords[i - 1]!;
    const [lat2, lng2] = coords[i]!;
    const mLat = (lat2 - lat1) * 111_320;
    const mLng =
      (lng2 - lng1) *
      111_320 *
      Math.cos((((lat1 + lat2) / 2) * Math.PI) / 180);
    total += Math.hypot(mLat, mLng);
  }
  return total;
}

function mockedCoordsFromRequest(route: Route): [number, number][] {
  if (route.request().method() === "POST") {
    const body = route.request().postDataJSON() as {
      coordinates?: [number, number][];
    };
    return body.coordinates ?? [];
  }
  const pathname = new URL(route.request().url()).pathname;
  const encoded = pathname.split("/walking/")[1] ?? "";
  return encoded
    .split(";")
    .map((pair) => {
      const [lng, lat] = pair.split(",").map(Number);
      return [lat, lng] as [number, number];
    })
    .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
}

async function mockMapbox(page: Page) {
  const fulfillDirections = async (route: Route) => {
    const coords = mockedCoordsFromRequest(route);
    const distance = Math.max(1, distanceMeters(coords));
    const geometry = coords.map(([lat, lng]) => [lng, lat]);
    const steps = coords.slice(0, -1).map(([lat, lng], i) => ({
      distance: Math.max(1, distance / Math.max(1, coords.length - 1)),
      duration: Math.max(1, distance / 1.4 / Math.max(1, coords.length - 1)),
      name: "Test Street",
      maneuver: {
        type: i === 0 ? "depart" : "turn",
        modifier: i === 0 ? undefined : "right",
        location: [lng, lat],
        instruction: i === 0 ? "Start on Test Street" : "Turn right onto Test Street",
      },
    }));

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        routes: [
          {
            distance,
            duration: distance / 1.4,
            geometry: { coordinates: geometry },
            legs: [{ steps }],
          },
        ],
      }),
    });
  };

  const fulfillMatching = async (route: Route) => {
    const coords = mockedCoordsFromRequest(route);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        matchings: [
          {
            confidence: 0.2,
            distance: Math.max(1, distanceMeters(coords)),
            geometry: {
              coordinates: coords.map(([lat, lng]) => [lng, lat]),
            },
          },
        ],
      }),
    });
  };

  const fulfillReverseGeocode = async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        features: [
          {
            text: "Test Street",
            place_type: ["street"],
          },
        ],
      }),
    });
  };

  await page.route("**/api/mapbox/walking-directions", fulfillDirections);
  await page.route("**/api/mapbox/walking-matching", fulfillMatching);
  await page.route("**/api/mapbox/geocode-reverse", fulfillReverseGeocode);
  await page.route("**/directions/v5/mapbox/walking/**", fulfillDirections);
  await page.route("**/matching/v5/mapbox/walking/**", fulfillMatching);
  await page.route("**/geocoding/v5/mapbox.places/**", fulfillReverseGeocode);
}

test.describe("smoke", () => {
  test.beforeEach(async ({ page }) => {
    await mockMapbox(page);
  });

  test("home redirects to marketing landing", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/landing\.html$/);
    await expect(
      page.getByRole("link", { name: "PaceCasso home" }),
    ).toBeVisible();
  });

  test("landing has one main button, Create", async ({ page }) => {
    await page.goto("/landing.html");
    await expect(
      page.locator("#site-nav").getByRole("link", { name: "Create", exact: true }),
    ).toHaveAttribute("href", "/create");
  });

  test("create offers upload and draw", async ({ page }) => {
    await page.goto("/create");
    await expect(page.getByRole("link", { name: /^Draw / })).toBeVisible();
    await page.getByRole("link", { name: /^Upload A logo/ }).click();
    await expect(page).toHaveURL(/\/draw\?city=nyc$/);
    await expect(page.getByText("Running in New York City.")).toBeVisible();
    await expect(page.getByText("Choose picture")).toBeVisible();
  });

  test("create offers text, which needs no picture", async ({ page }) => {
    let sent: { mode?: string; words?: string; imageBase64?: string } = {};
    await page.route("**/api/draw-job", async (route) => {
      sent = route.request().postDataJSON();
      await route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
    });
    await page.goto("/create");
    await page.getByRole("link", { name: /^Text / }).click();
    await page.getByLabel("Your words").fill("run nyc!");
    await page.getByRole("button", { name: "Show me" }).click();
    await expect.poll(() => sent.words).toBe("RUN NYC");
    expect(sent.mode).toBe("sketch");
    expect(sent.imageBase64).toContain("data:image/png");
  });

  test("a company sends its logo with the form", async ({ page }) => {
    await page.goto("/sponsors");
    await page.getByLabel("Company name").fill("Acme");
    await page.getByLabel("Website").fill("acme.com");
    await page.getByLabel("Your name").fill("Jo");
    await page.getByLabel("Work email").fill("jo@acme.com");
    await page.getByLabel("What do runners get").fill("Free socks");
    await page.getByRole("button", { name: "Send it" }).click();
    await expect(page.getByText("Got it. Thanks, Acme!")).toBeVisible();
  });

  test("draw goes from the city straight to the map, and back", async ({ page }) => {
    await page.goto("/create");
    await page.getByLabel("Where are you running?").selectOption("Chicago");
    // the helper here has said nothing, so it only has New York
    await expect(page.getByText("Not in Chicago yet.")).toHaveCount(2);
    await page.getByRole("link", { name: /^Draw / }).click();
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/^Chicago/).first()).toBeVisible();
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(page).toHaveURL(/\/create$/);
    // picked once: from now on it is one line
    await expect(page.getByText("Running in Chicago")).toBeVisible();
  });

  test("a drawing is still there after leaving, until Start over", async ({ page }) => {
    await page.goto("/create/draw?draw=1");
    await page.getByRole("button", { name: "Freehand", exact: true }).click({ timeout: 30_000 });
    const map = (await page.locator(".leaflet-container").boundingBox())!;
    await page.mouse.move(map.x + map.width * 0.5, map.y + map.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(map.x + map.width * 0.7, map.y + map.height * 0.7, { steps: 8 });
    await page.mouse.up();
    await expect(page.locator(".pace-otg-point")).toHaveCount(2);
    await page.goto("/");
    // another city starts empty and costs nothing here
    await page.goto("/create");
    await page.getByLabel("Where are you running?").selectOption("Washington, DC");
    await page.getByRole("link", { name: /^Draw Draw your own/ }).click();
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(".pace-otg-point")).toHaveCount(0);
    await page.goto("/create");
    await page.getByRole("button", { name: "Change city" }).click();
    await page.getByLabel("Where are you running?").selectOption("New York City");
    await page.getByRole("link", { name: /^Draw Your last drawing/ }).click();
    await expect(page.locator(".pace-otg-point")).toHaveCount(2, { timeout: 30_000 });
    await page.getByRole("button", { name: /start over/i }).first().click();
    await page.getByRole("link", { name: /^Draw / }).click();
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(".pace-otg-point")).toHaveCount(0);
  });

  test("a drawn route can be saved for later", async ({ page }) => {
    // no routing service here: the line itself is the route
    await page.goto("/create/draw?draw=1");
    await page.getByRole("button", { name: "Freehand", exact: true }).click({ timeout: 30_000 });
    const map = (await page.locator(".leaflet-container").boundingBox())!;
    await page.mouse.move(map.x + map.width * 0.4, map.y + map.height * 0.4);
    await page.mouse.down();
    await page.mouse.move(map.x + map.width * 0.7, map.y + map.height * 0.7, { steps: 8 });
    await page.mouse.up();
    await page.getByRole("button", { name: /^Done/ }).click({ timeout: 20_000 });
    await page.getByRole("button", { name: "Save for later" }).click({ timeout: 20_000 });
    await expect(page.getByText("Make a profile or sign in to save your route. A name is all it takes.")).toBeVisible({ timeout: 20_000 });
    await page.locator("#profile-name").fill("Saver");
    await page.getByRole("button", { name: "Make my profile" }).click();
    await page.getByLabel("What's it called?").fill("Sunday squiggle");
    await page.getByRole("button", { name: "Save it" }).click();
    await expect(page.getByText("Saved. It's under My routes, ready when you are.")).toBeVisible();
    await expect(page.getByText("Sunday squiggle").first()).toBeVisible();
  });

  test("saving a result on a phone opens the profile at the top", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    const points = [[40.72, -73.99], [40.73, -73.99], [40.73, -73.98], [40.72, -73.98], [40.72, -73.99]];
    const done = { status: "done", createdAt: 1, routes: [1, 2, 3].map((n) => ({ km: 3.9 + n, points, score: 0.5 })) };
    await page.route("**/api/draw-job**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(done) }));
    await page.goto(`/draw?job=${"a".repeat(32)}`);
    await page.getByRole("link", { name: "Save for later" }).last().click();
    await expect(page.getByText("Make a profile or sign in to save your route. A name is all it takes.")).toBeInViewport({ timeout: 20_000 });
  });

  test("the eraser shows what it erases, and grows with the size", async ({ page }) => {
    // no drawing helper here: the picture itself comes up to touch up
    await page.route("**/api/draw-job**", (r) => r.fulfill({ status: 500, body: "{}" }));
    await page.goto("/draw");
    await page.locator('input[type="file"]').first().setInputFiles("public/curated/draw-short-bolt.png");
    const canvas = page.getByLabel("Your picture - draw on it to edit");
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    const brush = page.locator("[data-brush]");
    const box = (await canvas.boundingBox())!;
    expect(Math.abs(box.width - box.height)).toBeLessThan(2); // a square picture stays square
    const rings: number[] = [];
    for (const size of ["S", "M", "L"]) {
      await page.getByRole("button", { name: size, exact: true }).click();
      await canvas.hover();
      await expect(brush.locator("span").first()).toBeVisible();
      rings.push((await brush.locator("span").first().boundingBox())!.width);
    }
    expect(rings[0]).toBeLessThan(rings[1]);
    expect(Math.abs(rings[2] - box.width * 0.1)).toBeLessThan(1.5); // the true width of the stroke
    await page.getByRole("button", { name: "Pen", exact: true }).click();
    await canvas.hover();
    await expect(brush).toHaveAttribute("data-brush", "pen");
    await page.mouse.move(2, 2);
    await expect(brush.locator("span").first()).toBeHidden();
  });

  test("Back closes the route editor and stays on the results", async ({ page }) => {
    const points = [[40.72, -73.99], [40.725, -73.99], [40.725, -73.985], [40.72, -73.99]];
    const done = { status: "done", createdAt: 1, routes: [{ km: 2, points, score: 0.5 }] };
    await page.route("**/api/draw-job**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(done) }));
    await page.goto(`/draw?job=${"b".repeat(32)}`);
    await page.getByRole("button", { name: "Edit route" }).first().click();
    const editor = page.getByRole("dialog");
    await expect(editor).toBeVisible();
    await page.goBack();
    await expect(editor).toBeHidden();
    await expect(page).toHaveURL(/job=b+$/);
    // a second time, closed with the button
    await page.getByRole("button", { name: "Edit route" }).first().click();
    await expect(editor).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(editor).toBeHidden();
    await expect(page).toHaveURL(/job=b+$/);
  });

  test("a route can be sent to a friend", async ({ page, request }) => {
    // a Gallery route has a page of its own already
    await page.goto("/gallery");
    await page.getByTitle("Preview T-Shirt on the map").click();
    await page.getByRole("button", { name: "Send to a friend" }).click();
    await expect(page.getByText(/Link copied|\/run\/draw-short-tshirt/)).toBeVisible();
    await page.goto("/run/draw-short-tshirt");
    await expect(page.getByRole("heading", { name: "Run it with me?" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "T-Shirt" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Get the file" })).toBeEnabled({ timeout: 10_000 });
    // someone's own route gets one when it is shared
    const points = [[40.72, -73.99], [40.725, -73.99], [40.725, -73.985], [40.72, -73.99]];
    const made = await request.post("/api/share", { data: { points }, headers: { Origin: "http://localhost:3000" } });
    const { id } = (await made.json()) as { id: string };
    await page.goto(`/run/${id}`);
    await expect(page.getByText(/^1\.\d mi \(/)).toBeVisible();
    const picture = await page.locator('meta[property="og:image"]').first().getAttribute("content");
    const got = await request.get(new URL(picture!).pathname + new URL(picture!).search);
    expect(got.headers()["content-type"]).toBe("image/jpeg");
    expect((await got.body()).length).toBeLessThan(300_000);
    expect((await request.get("/run/r-0000000000000000")).status()).toBe(404);
  });

  test("a wrong address still has the menu", async ({ page }) => {
    await page.goto("/no-such-page");
    await expect(page.getByRole("heading", { name: "Wrong turn" })).toBeVisible();
    await expect(page.getByRole("link", { name: "See the Gallery" })).toBeVisible();
  });

  test("ready-made runs open the Gallery in the city picked", async ({ page }) => {
    await page.goto("/create");
    await page.getByLabel("Where are you running?").selectOption("Chicago");
    await page.getByRole("link", { name: /ready-made run/ }).click();
    await expect(page).toHaveURL(/\/gallery$/);
    await expect(page.getByText("Running in Chicago")).toBeVisible();
    // and DRAW means drawing
    await page.goto("/create");
    await page.getByRole("link", { name: /^Draw / }).click();
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 30_000 });
  });

  test("like and follow need a profile, then fill the feed", async ({ page }) => {
    await page.goto("/community");
    await page.getByRole("link", { name: /^Follow .*Needs a free profile/ }).first().click();
    await expect(page.getByText("Make a free profile to like runs and follow runners.")).toBeVisible();
    await page.locator("#profile-name").fill("Tester");
    await page.getByRole("button", { name: "Make my profile" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Tester" })).toBeVisible();
    await page.getByRole("link", { name: "Find runners to follow" }).click();
    await expect(page.getByText("You don't follow anyone yet.")).toBeVisible();
    await page.getByRole("button", { name: /^Follow / }).first().click();
    await expect(page.getByRole("button", { name: /^Unfollow / })).toHaveCount(1);
    const heart = page.getByRole("button", { name: /^Like / }).first();
    await heart.click();
    await expect(page.locator('button[aria-pressed="true"]')).toBeEnabled();
    await page.goto("/gallery");
    const mine = page.locator('button[aria-pressed="true"][aria-label^="Like "]');
    await page.getByRole("button", { name: /^Like / }).first().click();
    await expect(mine).toBeEnabled();
    await page.reload();
    await expect(mine).toHaveCount(1);
  });

  test("Community by city: pick one, and it is new routes until there are likes", async ({ page }) => {
    await page.goto("/community");
    await page.getByRole("link", { name: "My city" }).click();
    await expect(page.getByText("Which city?")).toBeVisible();
    await page.locator("main").getByRole("link", { name: "Chicago", exact: true }).click();
    await expect(page.getByRole("heading", { name: "New in Chicago" })).toBeVisible();
    await expect(page.getByText("Nobody has run Chicago yet.")).toBeVisible();
    await page.goto("/emails-off?u=x&k=y");
    await page.getByRole("button", { name: "Turn them off" }).click();
    await expect(page.getByText("That link didn't work.")).toBeVisible();
  });

  test("the installed app opens the home page", async ({ page, request }) => {
    const app = await (await request.get("/manifest.webmanifest")).json();
    expect(app.short_name).toBe("Pace Casso");
    for (const icon of app.icons) expect((await request.get(icon.src)).status()).toBe(200);
    await page.goto(app.start_url);
    await expect(page).toHaveURL(/\/landing\.html$/);
  });

  test("the gallery sorts, filters and finds what is close", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 40.7756, longitude: -73.915 });
    await page.goto("/gallery");
    const first = page.locator("h3").first();
    await page.getByLabel("Sort by").selectOption("Shortest");
    await expect(first).toHaveText("Lightning Bolt");
    await page.getByLabel("Sort by").selectOption("Closest to me");
    await expect(first).toHaveText("Astoria Heart");
    await expect(page.getByText(/mi from you/).first()).toBeVisible();
    await page.getByLabel("Closest to").selectOption("Bay Ridge");
    await expect(first).toHaveText("Bay Ridge Star");
    await page.getByLabel("Length", { exact: true }).selectOption("Under 5 mi");
    await expect(page.getByText(/^\d+ pictures$/)).toBeAttached();
    await expect(page.getByRole("heading", { name: "Umbrella" })).toHaveCount(0);
    await page.getByTitle("Preview Bay Ridge Star on the map").click();
    await expect(page.getByRole("link", { name: /See where it starts/ })).toBeVisible();
    await page.getByRole("button", { name: "Send to my watch or app" }).click();
    await expect(page.getByRole("button", { name: "Get the file" })).toBeVisible();
    await page.getByLabel("How do I load it?").selectOption("Apple Watch");
    await expect(page.getByRole("button", { name: "Send the link to my iPhone" })).toBeVisible();
  });

  test("the same picture is one card, with its lengths underneath", async ({ page }) => {
    await page.goto("/gallery");
    const more = page.getByRole("button", { name: "Show more pictures" });
    while (await more.count()) await more.click();
    await expect(page.getByRole("heading", { name: "The Cat", exact: true })).toHaveCount(1);
    const cat = page.getByLabel("The Cat: pick a length");
    await cat.getByText("7.5 mi").click();
    await expect(page.getByText("Williamsburg to Clinton Hill")).toBeVisible();
    // a link to one of the lengths opens that one
    await page.goto("/gallery#draw-key-brooklyn");
    await expect(page.getByRole("dialog")).toContainText("Fort Greene");
    await page.goto("/rewards");
    await expect(page.getByLabel(/^GAS.*pick a length$/)).toBeVisible();
  });

  test("rewards has two tabs, and links find the right one", async ({ page }) => {
    await page.goto("/rewards#draw-gas-digital");
    await page.getByRole("dialog").getByRole("link", { name: /Upload your run/ }).click();
    await expect(page.getByText("Drop your run here")).toBeVisible();
    await page.getByRole("link", { name: "GAS Downtown" }).first().click();
    await expect(page.getByRole("dialog")).toContainText("GAS Downtown");
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // a picture that is not among the first twelve
    await page.goto("/gallery#draw-dc-umbrella");
    await expect(page.getByRole("dialog")).toContainText("Umbrella");
  });

  test("the gallery shows one city at a time", async ({ page }) => {
    await page.goto("/gallery");
    await page.getByLabel("Where are you running?").selectOption("Chicago");
    await expect(page.getByRole("heading", { name: "Martini", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Lightning Bolt" })).toHaveCount(0);
    // no tabs for other cities either
    await expect(page.getByRole("heading", { name: "Chicago Heart" })).toBeVisible();
    await expect(page.getByLabel("Chicago Heart: pick a length")).toHaveCount(0);
    await page.getByLabel("Where are you running?").selectOption("All cities");
    await expect(page.getByRole("heading", { name: "Lightning Bolt" })).toBeVisible();
    // six tabs on one card must scroll inside it, not push the page sideways
    await page.setViewportSize({ width: 360, height: 800 });
    await expect(page.getByLabel("Astoria Heart: pick a length")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  });

  test("the city on a profile is where the pages open, until another one is picked", async ({ page }) => {
    await page.goto("/profile");
    await page.getByLabel(/^Full name/).fill("City Tester");
    await page.getByLabel(/^Your city/).selectOption("Chicago");
    await page.getByRole("button", { name: /make my profile/i }).click();
    await expect(page.getByRole("button", { name: "Edit my profile" })).toBeVisible();
    await page.goto("/gallery");
    await expect(page.getByText("Running in Chicago")).toBeVisible();
    await expect(page.getByLabel("Where are you running?")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Lightning Bolt" })).toHaveCount(0);
    await page.goto("/create");
    await expect(page.getByText("Running in Chicago")).toBeVisible();
    await expect(page.getByRole("link", { name: /^Draw / })).toHaveAttribute("href", /city=chicago/);
    // another one just for now
    await page.getByRole("button", { name: "Change city" }).click();
    await page.getByLabel("Where are you running?").selectOption("San Francisco");
    await page.goto("/gallery");
    await expect(page.getByText("Running in San Francisco")).toBeVisible();
    // the next visit is home again
    await page.evaluate(() => sessionStorage.clear());
    await page.goto("/create");
    await expect(page.getByText("Running in Chicago")).toBeVisible();
  });

  test("the zip code on a profile finds what is close, and the form opens at the top", async ({ page }) => {
    await page.goto("/profile");
    await page.getByLabel(/^Full name/).fill("Zip Tester");
    await page.locator("#profile-zip").fill("11209");
    await page.getByRole("button", { name: /make my profile/i }).click();
    await page.getByRole("button", { name: "Edit my profile" }).click();
    await expect(page.locator("#profile-zip")).toHaveValue("11209");
    await expect(page.getByLabel(/^Full name/)).toBeInViewport();
    await page.goto("/gallery");
    await page.getByLabel("Sort by").selectOption("Closest to me");
    await expect(page.locator("h3").first()).toHaveText("Bay Ridge Star");
    await expect(page.getByText(/mi from your zip code/).first()).toBeVisible();
  });

  test("Back closes a route and stays on the Gallery", async ({ page }) => {
    await page.goto("/");
    await page.goto("/gallery");
    const preview = page.getByRole("dialog");
    await page.getByTitle("Preview T-Shirt on the map").click();
    await expect(preview).toBeVisible();
    await page.goBack();
    await expect(preview).toBeHidden();
    await expect(page).toHaveURL(/\/gallery$/);
    // closed with the button, it leaves no extra step behind
    await page.getByTitle("Preview T-Shirt on the map").click();
    await page.getByRole("button", { name: "Close preview" }).click();
    await expect(preview).toBeHidden();
    await page.goBack();
    await expect(page).toHaveURL(/3000\/(landing\.html)?$/);
    // opened by a link, closed, and off to the profile
    await page.goto("/gallery#draw-short-tshirt");
    await expect(preview).toBeVisible();
    await page.goBack();
    await expect(preview).toBeHidden();
    await page.getByTitle("Preview T-Shirt on the map").click();
    await page.getByRole("link", { name: "Add a run" }).click();
    await expect(page).toHaveURL(/\/profile$/);
  });

  test("help page loads", async ({ page }) => {
    await page.goto("/help");
    await expect(
      page.getByRole("heading", { level: 1, name: "Help" }),
    ).toBeVisible();
  });
});
