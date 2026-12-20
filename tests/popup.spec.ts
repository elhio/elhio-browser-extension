import type { BrowserContext, Worker } from "@playwright/test";

import {
  test,
  expect,
  seedSettings,
  readSettings,
  recordSwitches,
  signedIn,
  stubAccount,
  API_ORIGIN,
  USER_TOKEN,
  WEBSITE_ORIGIN,
} from "./fixtures";
import { popup } from "./pages/popup";

const SITE = "https://news.example/";

/** `chrome` as seen inside the extension service worker. */
declare const chrome: {
  storage: { local: { get(key: string): Promise<Record<string, unknown>> } };
};

/** Opens a website without images in a tab of its own, with the extension's script in it. */
async function openSite(context: BrowserContext): Promise<void> {
  await context.route(`${SITE}**`, (route) =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html><body>news</body>" })
  );
  const site = await context.newPage();
  await site.goto(SITE);
  await site.waitForSelector("elhio-menu", { state: "attached", timeout: 15_000 });
}

const readLastAccount = (worker: Worker) =>
  worker.evaluate(() => chrome.storage.local.get("lastAccount").then((stored) => stored.lastAccount ?? null));

test.beforeEach(async ({ serviceWorker }) => {
  // Skip onboarding so the popup renders its normal menu.
  await seedSettings(serviceWorker, { hasCompletedSetup: true, isActive: true });
});

test("toggling the status switch disables scanning", async ({
  page,
  extensionId,
  serviceWorker,
}) => {
  const menu = popup(page, extensionId);
  await menu.goto();

  await expect(menu.statusToggle()).toBeEnabled();
  await menu.toggleStatus();

  await expect.poll(() => readSettings(serviceWorker).then((s) => s.isActive)).toBe(false);
});

test("changing the handling action updates the stored action", async ({
  page,
  extensionId,
  serviceWorker,
}) => {
  const menu = popup(page, extensionId);
  await menu.goto();

  await menu.openHandling();
  await menu.selectAction("blur");

  await expect
    .poll(() => readSettings(serviceWorker).then((s) => s.detectionAction))
    .toBe("blur");
});

test("choosing the full check in the popup persists it", async ({ page, extensionId, serviceWorker }) => {
  const menu = popup(page, extensionId);
  await menu.goto();

  await menu.openCheck();
  await menu.selectCheck("full");

  await expect
    .poll(() => readSettings(serviceWorker).then((s) => s.useDetectorLocalModel))
    .toBe(true);
});

test("the switch is drawn as it is set, and moves only when it is clicked", async ({ page, extensionId }) => {
  const menu = popup(page, extensionId);
  const seen = await recordSwitches(page);
  await menu.goto();

  await expect(menu.statusToggle()).toBeChecked();
  // Two frames: a transition caused by the first drawing would have started by then
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  expect(await seen()).toEqual(["true"]);

  await menu.toggleStatus();
  await expect.poll(seen).toContain("moves");
});

test("the status says what happens on the website", async ({ page, context, extensionId, serviceWorker }) => {
  await openSite(context);
  const menu = popup(page, extensionId);

  await menu.gotoOver(SITE);
  await expect(menu.status()).toHaveAttribute("data-status", "waiting");

  await menu.gotoOver(SITE, { stats: { checked: 24, flagged: 3 } });
  await expect(menu.status()).toHaveAttribute("data-status", "flagged");
  await expect(menu.statusDetail()).toContainText(/3\D+24/);

  await menu.toggleStatus();
  await expect(menu.status()).toHaveAttribute("data-status", "off");
  await expect.poll(() => readSettings(serviceWorker).then((s) => s.isActive)).toBe(false);
});

test("a page that isn't a website can't be skipped", async ({ page, extensionId }) => {
  const menu = popup(page, extensionId);
  await menu.goto();

  await expect(menu.status()).toHaveAttribute("data-status", "unsupported");
  await expect(menu.skip()).toBeDisabled();
});

test("skipping a website can be undone", async ({ page, context, extensionId, serviceWorker }) => {
  await openSite(context);
  const menu = popup(page, extensionId);
  await menu.gotoOver(SITE);

  const firstLine = await menu.status().innerText();
  await menu.skip().click();
  await expect(menu.status()).toHaveAttribute("data-status", "skipped");
  // The first line is about the extension, which is still on
  await expect(menu.status()).toHaveText(firstLine);
  await expect.poll(() => readSettings(serviceWorker).then((s) => s.exceptionSites)).toEqual(["news.example"]);

  await menu.skip().click();
  await expect(menu.status()).toHaveAttribute("data-status", "waiting");
  await expect.poll(() => readSettings(serviceWorker).then((s) => s.exceptionSites)).toEqual([]);
});

test("a website is skipped with and without www", async ({ page, context, extensionId, serviceWorker }) => {
  await seedSettings(serviceWorker, {
    hasCompletedSetup: true,
    isActive: true,
    exceptionSites: ["www.news.example"],
  });
  await openSite(context);
  const menu = popup(page, extensionId);
  await menu.gotoOver(SITE);

  await expect(menu.status()).toHaveAttribute("data-status", "skipped");
  await menu.skip().click();
  await expect(menu.status()).toHaveAttribute("data-status", "waiting");
  await expect.poll(() => readSettings(serviceWorker).then((s) => s.exceptionSites)).toEqual([]);
});

test("a website that was open before can be reloaded from the popup", async ({ page, context, extensionId }) => {
  await openSite(context);
  const menu = popup(page, extensionId);
  await menu.gotoOver(SITE, { silentUntilReload: true });

  await expect(menu.status()).toHaveAttribute("data-status", "unreached");
  await menu.reload().click();

  await expect(menu.skip()).toBeEnabled();
  await expect(menu.status()).toHaveAttribute("data-status", "waiting");
});

test("without an account there is a log-in and no space", async ({ page, context, extensionId }) => {
  await context.route(`${WEBSITE_ORIGIN}/**`, (route) => route.fulfill({ contentType: "text/html", body: "stub" }));
  const menu = popup(page, extensionId);
  await menu.goto();

  await expect(menu.statusToggle()).toBeVisible();
  await expect(menu.userMenu()).toHaveCount(0);
  await expect(menu.spaceField()).toHaveCount(0);

  const [tab] = await Promise.all([context.waitForEvent("page"), menu.logIn().click()]);
  await tab.waitForURL(/\/login\?source=extension/);
});

test("the account is there at once on the next opening, and gone after logging out", async ({
  page,
  context,
  extensionId,
  serviceWorker,
}) => {
  await stubAccount(context);
  await seedSettings(serviceWorker, { ...signedIn(USER_TOKEN), hasCompletedSetup: true });
  const menu = popup(page, extensionId);
  await menu.goto();

  await menu.userMenu().click();
  await expect(menu.userName()).toHaveText("Ada Lovelace");
  await expect(menu.tokens()).toContainText(/12\D480\D+50\D000/);
  await expect
    .poll(() => readLastAccount(serviceWorker).then((known) => Object.keys(known ?? {}).sort()))
    .toEqual(["profile", "profileFetchedAt", "session", "spaces", "subscription", "subscriptionFetchedAt", "usage"]);

  // From here on the API never answers
  await context.unroute(`${API_ORIGIN}/**`);
  await context.route(`${API_ORIGIN}/**`, () => {});
  await menu.goto();
  await expect(menu.spaceField()).toBeVisible();
  await menu.userMenu().click();
  await expect(menu.userName()).toHaveText("Ada Lovelace");

  await menu.logOut().click();
  await expect(menu.logIn()).toBeVisible();
  await expect(menu.spaceField()).toHaveCount(0);
  await expect.poll(() => readLastAccount(serviceWorker)).toBeNull();
});

test("the space can be chosen, and says when it no longer fits the targets", async ({
  page,
  context,
  extensionId,
  serviceWorker,
}) => {
  await stubAccount(context);
  await seedSettings(serviceWorker, {
    ...signedIn(USER_TOKEN),
    hasCompletedSetup: true,
    targets: { aiGenerated: true, violent: false, explicit: false },
  });
  const menu = popup(page, extensionId);
  await menu.goto();

  await menu.spaceField().click();
  await menu.spaceOption("s2").click();
  await expect.poll(() => readSettings(serviceWorker).then((s) => s.verificatorSpace)).toBe("s2");
  await expect(menu.fieldNote()).toHaveCount(0);

  await menu.openTargets();
  await menu.selectTarget("violent");
  await page.keyboard.press("Escape");
  await expect(menu.fieldNote()).toBeVisible();

  await menu.spaceField().click();
  await expect(menu.spaceOption("s2")).toHaveAttribute("aria-disabled", "true");
  await menu.spaceOption("none").click();
  await expect.poll(() => readSettings(serviceWorker).then((s) => s.verificatorSpace)).toBeNull();
  await expect(menu.fieldNote()).toHaveCount(0);
});
