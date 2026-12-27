import type { BrowserContext, Page, Worker } from "@playwright/test";

import { test, expect, seedSettings, signedIn, API_ORIGIN, WEBSITE_ORIGIN } from "./fixtures";
import { serveImagePage, type ImagePage } from "./pages/imagePage";

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
/** An access token naming a user, which a check needs; nothing verifies it here. */
const TOKEN = [encode({ alg: "HS256" }), encode({ sub: "u1" }), "signature"].join(".");

const json = (status: number, body: unknown) => ({
  status,
  contentType: "application/json",
  body: JSON.stringify(body),
});

interface Api {
  /** The score the closer check gives for AI generation. */
  score: number;
  /** Statuses to refuse the next calls of a path with, in order. */
  refuse?: Record<string, number[]>;
  /** How many reads of the status the rate limit refuses first, each for a second. */
  limited?: number;
  /** The seconds the rate limit refuses the next creation for. */
  tooFast?: number;
}

/** Answers the API's part of a closer check, and returns the bodies it was sent. */
async function stubApi(context: BrowserContext, { score, refuse = {}, limited = 0, tooFast = 0 }: Api) {
  const sent: { path: string; body: unknown }[] = [];
  await context.route(`${API_ORIGIN}/**`, (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace("/api/v1", "");
    if (request.method() === "POST" && path !== "/upload") {
      sent.push({ path, body: request.postDataJSON() });
      const refusal = refuse[path]?.shift();
      if (refusal) return route.fulfill(json(refusal, { detail: "Technical English" }));
      if (path === "/predictions" && tooFast > 0) {
        const headers = { "retry-after": String(tooFast) };
        tooFast = 0;
        return route.fulfill({ ...json(429, { detail: "Technical English" }), headers });
      }
    }
    switch (path) {
      case "/predictions":
        return route.fulfill(
          json(201, { id: "p1", status: "pending_upload", upload_data: { url: `${API_ORIGIN}/upload`, fields: {} } })
        );
      case "/predictions/p1/status":
        if (limited-- > 0) {
          return route.fulfill({
            ...json(429, { detail: "Rate limit exceeded. Try again in 1 seconds." }),
            headers: { "retry-after": "1" },
          });
        }
        return route.fulfill(json(200, { id: "p1", status: "completed" }));
      case "/predictions/p1":
        return route.fulfill(
          json(200, {
            id: "p1",
            status: "completed",
            scores: [
              {
                target: { id: "t1", name: "AI-Generated", description: "Detect AI" },
                score,
                label: `Closer verdict ${score}`,
                description: "The closer explanation",
              },
            ],
          })
        );
      case "/spaces/e2e-space":
        return route.fulfill(
          json(200, {
            id: "e2e-space",
            name: "Default",
            enabled_targets: [{ id: "t1", name: "AI-Generated", reactions: { 0: "Authentic", 1: "AI-generated" } }],
          })
        );
      case "/reactions":
        return route.fulfill(json(201, { id: "r1", media_kept: true }));
      case "/predictions/shares":
        return route.fulfill(json(201, { id: "s1", share_url: "https://elhio.test/a/s1", expired_at: "2026-01-01" }));
      default:
        return route.fulfill(json(200, {}));
    }
  });
  return sent;
}

/** Opens the page with `blur` as the action and waits for the first check to finish. */
async function openImage(page: Page, serviceWorker: Worker, site: ImagePage, flagged: boolean) {
  await seedSettings(serviceWorker, {
    ...signedIn(TOKEN),
    verificatorSpace: "e2e-space",
    hasCompletedSetup: true,
    hasPromptedSetup: true,
    detectionAction: "blur",
  });
  await page.goto(site.url);
  const image = page.getByAltText("photo");
  await openMenu(page);
  await expect(page.getByText(flagged ? "Strong signs of AI generation" : "No signs of AI generation")).toBeVisible();
  if (flagged) await expect(image).toHaveClass(/elhio-action-blur/);
  else await expect(image).not.toHaveClass(/elhio-action-blur/);
  return image;
}

/** The ring's own shadow root is closed, so it is clicked where it is on the page. */
async function openMenu(page: Page) {
  const ring = page.locator("[data-elhio-ring]");
  await ring.waitFor({ state: "attached", timeout: 15_000 });
  const box = (await ring.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

const lookCloser = (page: Page) => page.getByRole("button", { name: "Look closer" });
const action = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

let site: ImagePage;
test.afterEach(() => site.close());

test("a closer check uncovers an image the first check flagged", async ({ page, context, serviceWorker }) => {
  site = await serveImagePage({ flagged: true });
  await stubApi(context, { score: 4 });
  const image = await openImage(page, serviceWorker, site, true);

  await lookCloser(page).click();

  await expect(page.getByText("Closer verdict 4")).toBeVisible();
  await expect(image).not.toHaveClass(/elhio-action-blur/);
});

test("a closer check covers an image the first check let through", async ({ page, context, serviceWorker }) => {
  site = await serveImagePage({ flagged: false });
  await stubApi(context, { score: 96 });
  const image = await openImage(page, serviceWorker, site, false);

  await lookCloser(page).click();

  await expect(page.getByText("Closer verdict 96")).toBeVisible();
  await expect(image).toHaveClass(/elhio-action-blur/);
});

test("feedback says what became of it, and is taken once", async ({ page, context, serviceWorker }) => {
  site = await serveImagePage({ flagged: false });
  const sent = await stubApi(context, { score: 4, refuse: { "/reactions": [500] } });
  await openImage(page, serviceWorker, site, false);
  await lookCloser(page).click();

  await action(page, "Mark as incorrect").click();
  await page.getByLabel("Expected result").selectOption({ label: "AI-generated" });
  await page.getByLabel("Note").fill("looks generated");
  await action(page, "Send feedback").click();

  // Refused: what was written stays, and it can be sent again
  await expect(page.getByText("The feedback couldn't be sent. Try again in a moment.")).toBeVisible();
  await expect(page.getByLabel("Note")).toHaveValue("looks generated");
  await action(page, "Send feedback").click();

  // Back at the result, where the thumb is marked; nothing else is said about it
  await expect(page.getByText("Closer verdict 4")).toBeVisible();
  await expect(action(page, "Mark as incorrect")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/thanks/i)).toHaveCount(0);

  const reactions = sent.filter(({ path }) => path === "/reactions");
  expect(reactions).toHaveLength(2);
  expect(reactions[1]!.body).toEqual({
    prediction_id: "p1",
    target_id: "t1",
    is_positive: false,
    key_value: 1,
    description: "looks generated",
  });

  await action(page, "Close").click();
  await openMenu(page);
  await expect(action(page, "Mark as incorrect")).toBeDisabled();
  await expect(action(page, "Mark as incorrect")).toHaveAttribute("aria-pressed", "true");
  await expect(action(page, "Mark as correct")).toBeDisabled();
});

test("skipping the details sends the bare answer once and leads back to the result", async ({
  page,
  context,
  serviceWorker,
}) => {
  site = await serveImagePage({ flagged: false });
  const sent = await stubApi(context, { score: 4 });
  await openImage(page, serviceWorker, site, false);
  await lookCloser(page).click();

  await action(page, "Mark as correct").click();
  await action(page, "Skip").click();
  await expect(action(page, "Mark as correct")).toHaveAttribute("aria-pressed", "true");

  await action(page, "Close").click();
  await openMenu(page);
  await expect(action(page, "Mark as correct")).toHaveAttribute("aria-pressed", "true");
  expect(sent.filter(({ path }) => path === "/reactions").map(({ body }) => body)).toEqual([
    { prediction_id: "p1", target_id: "t1", is_positive: true, key_value: null, description: null },
  ]);
});

test("feedback that was given before says so, and leads back", async ({ page, context, serviceWorker }) => {
  site = await serveImagePage({ flagged: false });
  await stubApi(context, { score: 4, refuse: { "/reactions": [409] } });
  await openImage(page, serviceWorker, site, false);
  await lookCloser(page).click();

  await action(page, "Mark as correct").click();
  await action(page, "Send feedback").click();
  await expect(page.getByText("You already gave feedback on this result.")).toBeVisible();

  await action(page, "Back").click();
  await expect(page.getByText("Closer verdict 4")).toBeVisible();
  await expect(action(page, "Mark as correct")).toBeDisabled();
  await expect(action(page, "Mark as incorrect")).toBeDisabled();
});

test("closing the feedback form still sends the bare answer", async ({ page, context, serviceWorker }) => {
  site = await serveImagePage({ flagged: false });
  const sent = await stubApi(context, { score: 4 });
  await openImage(page, serviceWorker, site, false);
  await lookCloser(page).click();

  await action(page, "Mark as correct").click();
  // Only a wrong result has an expected one
  await expect(page.getByLabel("Note")).toBeVisible();
  await expect(page.getByLabel("Expected result")).toHaveCount(0);
  await action(page, "Close").click();

  await expect.poll(() => sent.filter(({ path }) => path === "/reactions").map(({ body }) => body)).toEqual([
    { prediction_id: "p1", target_id: "t1", is_positive: true, key_value: null, description: null },
  ]);
});

test("sharing twice shows the same link", async ({ page, context, serviceWorker }) => {
  site = await serveImagePage({ flagged: false });
  const sent = await stubApi(context, { score: 4 });
  await openImage(page, serviceWorker, site, false);
  await lookCloser(page).click();

  const link = page.locator('input[value="https://elhio.test/a/s1"]');
  await action(page, "Share result").click();
  await action(page, "Cancel").click();
  await expect(page.getByText("Closer verdict 4")).toBeVisible();

  await action(page, "Share result").click();
  await action(page, "Create link").click();
  await expect(link).toBeVisible();

  await action(page, "Back").click();
  await action(page, "Share result").click();
  await expect(link).toBeVisible();
  const shares = sent.filter(({ path }) => path === "/predictions/shares");
  expect(shares).toHaveLength(1);
  // 24 hours unless something else is chosen, as on the website
  expect(shares[0]!.body).toMatchObject({ expires_in: 1 });
});

test("a closer check waits out the rate limit on its status", async ({ page, context, serviceWorker }) => {
  site = await serveImagePage({ flagged: true });
  // The check runs on, and is paid for: a read of its status that is refused is made again
  await stubApi(context, { score: 4, limited: 2 });
  await openImage(page, serviceWorker, site, true);

  await lookCloser(page).click();

  await expect(page.getByText("Closer verdict 4")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("You've reached your limit", { exact: false })).toHaveCount(0);
});

test("a rate limit says when the check can be tried again", async ({ page, context, serviceWorker }) => {
  site = await serveImagePage({ flagged: false });
  // A wait longer than the extension waits out by itself
  await stubApi(context, { score: 4, tooFast: 45 });
  await openImage(page, serviceWorker, site, false);
  await lookCloser(page).click();

  await expect(
    page.getByText("That was too many checks at once. Please try again in 45 seconds.")
  ).toBeVisible();
  await expect(page.getByText("Technical English")).toHaveCount(0);

  // It passes by itself: the same check can be tried again
  await lookCloser(page).click();
  await expect(page.getByText("Closer verdict 4")).toBeVisible();
});

test("out of tokens leads to where they are sold", async ({ page, context, serviceWorker }) => {
  site = await serveImagePage({ flagged: false });
  await stubApi(context, { score: 4, refuse: { "/predictions": [402] } });
  await openImage(page, serviceWorker, site, false);
  await lookCloser(page).click();

  await expect(page.getByText("You're out of tokens for this billing cycle.", { exact: false })).toBeVisible();
  await expect(page.getByText("Technical English")).toHaveCount(0);
  // The same check would fail again until there are tokens
  await expect(lookCloser(page)).toHaveCount(0);

  await context.route(`${WEBSITE_ORIGIN}/**`, (route) => route.fulfill({ contentType: "text/html", body: "stub" }));
  const [billing] = await Promise.all([context.waitForEvent("page"), action(page, "Buy tokens").click()]);
  await billing.waitForURL(/\/settings\/billing\?.*card=bundle/);

  // Back from there, it can be tried again
  await page.bringToFront();
  await lookCloser(page).click();
  await expect(page.getByText("Closer verdict 4")).toBeVisible();
});

test("the next step is always in the right corner", async ({ page, context, serviceWorker }) => {
  site = await serveImagePage({ flagged: true });
  await stubApi(context, { score: 96 });
  const image = await openImage(page, serviceWorker, site, true);
  const menu = page.getByRole("dialog", { name: "Elhio" });

  const place = async (name: string) => {
    const [box, frame] = [(await action(page, name).boundingBox())!, (await menu.boundingBox())!];
    return { left: box.x - frame.x, right: frame.x + frame.width - box.x - box.width };
  };
  const CORNER = 16;

  expect((await place("Look closer")).right).toBeCloseTo(CORNER, 0);
  expect((await place("Show image")).right).toBeGreaterThan(100);

  await lookCloser(page).click();
  await expect(page.getByText("Closer verdict 96")).toBeVisible();
  await expect(lookCloser(page)).toHaveCount(0);
  expect((await place("Show image")).right).toBeCloseTo(CORNER, 0);
  expect((await place("Share result")).left).toBeCloseTo(CORNER, 0);

  await action(page, "Show image").click();
  await expect(image).not.toHaveClass(/elhio-action-blur/);
  expect((await place("Hide again")).right).toBeCloseTo(CORNER, 0);

  // The finding stays in sight from another target's tab
  await page.getByRole("tab", { name: "Violent" }).click();
  await expect(page.getByRole("tab", { name: /AI-generated\s+Closer verdict 96/ })).toBeVisible();
  await expect(action(page, "Share result")).toHaveCount(0);
});

test("without an account the menu says what it is for", async ({ page, context, serviceWorker }) => {
  site = await serveImagePage({ flagged: false });
  await stubApi(context, { score: 4 });
  await openImage(page, serviceWorker, site, false);
  await expect(page.getByText("to have Elhio look closer.")).toHaveCount(0);

  await seedSettings(serviceWorker, { hasCompletedSetup: true, hasPromptedSetup: true, detectionAction: "blur" });
  await expect(page.getByText("Log in to have Elhio look closer.")).toBeVisible();

  await context.route(`${WEBSITE_ORIGIN}/**`, (route) => route.fulfill({ contentType: "text/html", body: "stub" }));
  const [login] = await Promise.all([context.waitForEvent("page"), action(page, "Log in").click()]);
  await login.waitForURL(/\/login|mode=login|auth/);
});

test("the menu stays in the window when the result makes it grow", async ({ page, context, serviceWorker }) => {
  await page.setViewportSize({ width: 800, height: 240 });
  site = await serveImagePage({ flagged: false });
  await stubApi(context, { score: 4 });
  await openImage(page, serviceWorker, site, false);
  const menu = page.getByRole("dialog", { name: "Elhio" });
  const before = (await menu.boundingBox())!;

  await lookCloser(page).click();
  await expect(page.getByText("The closer explanation")).toBeVisible();

  await expect.poll(async () => (await menu.boundingBox())!.y).toBeLessThan(before.y);
  const after = (await menu.boundingBox())!;
  expect(after.y + after.height).toBeLessThanOrEqual(240 - 8);

  // On the narrowest phones it keeps its distance on both sides
  await page.setViewportSize({ width: 320, height: 480 });
  await expect.poll(async () => (await menu.boundingBox())!.width).toBe(304);
});

test("a result stays open when the form before it was larger", async ({ page, context, serviceWorker }) => {
  site = await serveImagePage({ flagged: false });
  await stubApi(context, { score: 4 });
  await openImage(page, serviceWorker, site, false);
  await lookCloser(page).click();
  await action(page, "Mark as incorrect").click();
  await action(page, "Skip").click();
  await expect(page.getByText("Closer verdict 4")).toBeVisible();

  // The pointer is still where "Skip" was, far below the result, and moves a little
  const { x, y, height } = (await page.getByRole("dialog", { name: "Elhio" }).boundingBox())!;
  await page.mouse.move(x + 200, y + height + 80);
  await page.mouse.move(x + 204, y + height + 84);
  await page.waitForTimeout(500);
  await expect(page.getByText("Closer verdict 4")).toBeVisible();

  // Once it has been at the menu, leaving closes it
  await page.mouse.move(x + 100, y + 20);
  // The browser merges moves within one frame
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.mouse.move(x + 100, y + height + 120);
  await expect(page.getByRole("dialog", { name: "Elhio" })).toHaveCount(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`the menu has the popup's background in ${colorScheme} mode`, async ({
    page,
    context,
    serviceWorker,
    extensionId,
  }) => {
    site = await serveImagePage({ flagged: false });
    await stubApi(context, { score: 4 });
    await page.emulateMedia({ colorScheme });
    await openImage(page, serviceWorker, site, false);

    const popup = await context.newPage();
    await popup.emulateMedia({ colorScheme });
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    const background = await popup.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await expect(page.getByRole("dialog", { name: "Elhio" })).toHaveCSS("background-color", background);
  });
}

test("the menu works by keyboard and keeps its size on any page", async ({ page, context, serviceWorker }) => {
  site = await serveImagePage({ flagged: false });
  await stubApi(context, { score: 4 });
  await openImage(page, serviceWorker, site, false);
  const menu = page.getByRole("dialog", { name: "Elhio" });

  // The page's root size is 10px; the menu's texts and controls are sized in pixels
  await expect(menu).toHaveCSS("font-size", "14px");
  expect((await lookCloser(page).boundingBox())!.height).toBe(36);

  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Violent" })).toBeFocused();
  await expect(page.getByRole("tabpanel", { name: "Violent" })).toContainText("No signs of violence");

  // Escape closes the menu and leaves the keyboard on the ring, which opens it again
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(menu).toBeVisible();
});
