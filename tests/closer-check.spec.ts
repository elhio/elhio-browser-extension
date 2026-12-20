import type { BrowserContext, Page, Worker } from "@playwright/test";

import { test, expect, seedSettings, signedIn, API_ORIGIN } from "./fixtures";
import { serveImagePage, type ImagePage } from "./pages/imagePage";

/** An access token naming a user, which a check needs; nothing verifies it here. */
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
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
}

/** Answers the API's part of a closer check, and returns the bodies it was sent. */
async function stubApi(context: BrowserContext, { score, refuse = {} }: Api) {
  const sent: { path: string; body: unknown }[] = [];
  await context.route(`${API_ORIGIN}/**`, (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace("/api/v1", "");
    if (request.method() === "POST" && path !== "/upload") {
      sent.push({ path, body: request.postDataJSON() });
      const refusal = refuse[path]?.shift();
      if (refusal) return route.fulfill(json(refusal, { detail: "Technical English" }));
    }
    switch (path) {
      case "/predictions":
        return route.fulfill(
          json(201, { id: "p1", status: "pending_upload", upload_data: { url: `${API_ORIGIN}/upload`, fields: {} } })
        );
      case "/predictions/p1/status":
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
  await expect(page.getByText("Thanks, feedback sent", { exact: true })).toBeVisible();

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
  await action(page, "Create link").click();
  await expect(link).toBeVisible();

  await action(page, "Close").click();
  await openMenu(page);
  await action(page, "Share result").click();
  await expect(link).toBeVisible();
  expect(sent.filter(({ path }) => path === "/predictions/shares")).toHaveLength(1);
});

test("out of tokens leads to the account settings", async ({ page, context, serviceWorker }) => {
  site = await serveImagePage({ flagged: false });
  await stubApi(context, { score: 4, refuse: { "/predictions": [402] } });
  await openImage(page, serviceWorker, site, false);
  await lookCloser(page).click();

  await expect(page.getByText("You're out of tokens for this billing cycle.", { exact: false })).toBeVisible();
  await expect(page.getByText("Technical English")).toHaveCount(0);

  const [settings] = await Promise.all([context.waitForEvent("page"), action(page, "Buy tokens").click()]);
  await expect(settings).toHaveURL(/options\.html#account$/);
  await expect(settings.getByRole("heading", { name: "Account" })).toBeInViewport();
});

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
