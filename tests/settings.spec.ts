import {
  test,
  expect,
  seedSettings,
  readSettings,
  recordSwitches,
  signedIn,
  stubAccount,
  USER_TOKEN,
  WEBSITE_ORIGIN,
} from "./fixtures";
import { settingsDashboard } from "./pages/settings";

test.beforeEach(async ({ serviceWorker }) => {
  // options.html renders the settings only once setup is complete.
  await seedSettings(serviceWorker, {
    hasCompletedSetup: true,
    isActive: true,
    detectionAction: "mark",
  });
});

test("changing the flag action on the settings page persists it", async ({
  page,
  extensionId,
  serviceWorker,
}) => {
  const dashboard = settingsDashboard(page, extensionId);
  await dashboard.goto();

  await expect(dashboard.actionRadio("mark")).toBeChecked();
  await dashboard.selectAction("blur");

  await expect
    .poll(() => readSettings(serviceWorker).then((s) => s.detectionAction))
    .toBe("blur");
  await expect(dashboard.actionRadio("blur")).toBeChecked();
});

test("toggling the master status on the settings page persists it", async ({
  page,
  extensionId,
  serviceWorker,
}) => {
  const dashboard = settingsDashboard(page, extensionId);
  await dashboard.goto();

  await dashboard.toggleStatus();

  await expect.poll(() => readSettings(serviceWorker).then((s) => s.isActive)).toBe(false);
});

test("choosing the quick check on the settings page persists it", async ({
  page,
  extensionId,
  serviceWorker,
}) => {
  await seedSettings(serviceWorker, { hasCompletedSetup: true, useDetectorLocalModel: true });
  const dashboard = settingsDashboard(page, extensionId);
  await dashboard.goto();

  await expect(dashboard.checkRadio("full")).toBeChecked();
  await dashboard.checkRadio("quick").check();

  await expect
    .poll(() => readSettings(serviceWorker).then((s) => s.useDetectorLocalModel))
    .toBe(false);
});

test("everything is drawn as it is set, and moves only when it is clicked", async ({
  page,
  extensionId,
  serviceWorker,
}) => {
  // Everything differs from the defaults a page could start with
  await seedSettings(serviceWorker, {
    hasCompletedSetup: true,
    isActive: true,
    targets: { aiGenerated: true, violent: false, explicit: false },
    detectionAction: "hide",
    useDetectorLocalModel: true,
  });
  const dashboard = settingsDashboard(page, extensionId);
  const seen = await recordSwitches(page);
  await dashboard.goto();

  await expect(dashboard.statusToggle()).toBeChecked();
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  // Status, three targets, three actions, two checks
  expect(await seen()).toEqual(["true true false false false false true true false"]);

  await dashboard.toggleStatus();
  await expect.poll(seen).toContain("moves");
});

test("a click on a row's text reaches its control, and one target always stays on", async ({
  page,
  extensionId,
  serviceWorker,
}) => {
  const dashboard = settingsDashboard(page, extensionId);
  await dashboard.goto();

  await page.getByText("A blank space on the website until you reveal it.").click();
  await expect(dashboard.actionRadio("hide")).toBeChecked();

  await page.getByText("Nudity or sexual content.").click();
  await page.getByText("Graphic violence, injuries or blood.").click();
  await expect(dashboard.targetSwitch("aiGenerated")).toHaveAttribute("aria-disabled", "true");
  // Forced, as Playwright waits for a disabled control to become enabled
  await page.getByText("Created or edited with AI, including deepfakes.").click({ force: true });

  await expect
    .poll(() => readSettings(serviceWorker).then((s) => [s.detectionAction, s.targets]))
    .toEqual(["hide", { aiGenerated: true, violent: false, explicit: false }]);
});

test("a space can be chosen, and stays chosen when it no longer fits the targets", async ({
  page,
  context,
  extensionId,
  serviceWorker,
}) => {
  const space = () => readSettings(serviceWorker).then((s) => s.verificatorSpace);
  await stubAccount(context);
  await seedSettings(serviceWorker, {
    ...signedIn(USER_TOKEN),
    hasCompletedSetup: true,
    targets: { aiGenerated: true, violent: false, explicit: false },
  });
  const dashboard = settingsDashboard(page, extensionId);
  await dashboard.goto();

  await expect(dashboard.spaceRadio("none")).toBeChecked();
  await dashboard.spaceRadio("s2").check();
  await expect.poll(space).toBe("s2");

  await dashboard.targetSwitch("violent").click();
  await expect(dashboard.spaces()).toContainText("This space doesn't check for violence.");
  await page.reload();
  await expect(dashboard.spaceRadio("s2")).toBeChecked();
  await expect(dashboard.spaces()).toContainText("This space doesn't check for violence.");

  await dashboard.spaceRadio("none").check();
  await expect.poll(space).toBeNull();
  await expect(dashboard.spaceRadio("s2")).toHaveAttribute("aria-disabled", "true");
});

test("without an account, the space points to the one log-in in the bar", async ({ page, context, extensionId }) => {
  await context.route(`${WEBSITE_ORIGIN}/**`, (route) => route.fulfill({ contentType: "text/html", body: "stub" }));
  const dashboard = settingsDashboard(page, extensionId);
  await dashboard.goto();

  await expect(dashboard.spaceLogInNote()).toBeVisible();
  await expect(dashboard.spaces().getByRole("button")).toHaveCount(0);

  const [tab] = await Promise.all([context.waitForEvent("page"), dashboard.logIn().click()]);
  await tab.waitForURL(/\/login\?source=extension/);
});

test("logging out in the bar leaves the settings as they are", async ({
  page,
  context,
  extensionId,
  serviceWorker,
}) => {
  await stubAccount(context);
  await seedSettings(serviceWorker, {
    ...signedIn(USER_TOKEN),
    hasCompletedSetup: true,
    detectionAction: "hide",
  });
  const dashboard = settingsDashboard(page, extensionId);
  await dashboard.goto();

  await dashboard.userMenu().click();
  await expect(dashboard.userName()).toHaveText("Ada Lovelace");
  await dashboard.logOut().click();

  await expect(dashboard.logIn()).toBeVisible();
  await expect(dashboard.spaceLogInNote()).toBeVisible();
  await expect(dashboard.actionRadio("hide")).toBeChecked();
});

test("a website can be skipped by its address, taken off the list and put back", async ({
  page,
  extensionId,
  serviceWorker,
}) => {
  const sites = () => readSettings(serviceWorker).then((s) => s.exceptionSites);
  await seedSettings(serviceWorker, {
    hasCompletedSetup: true,
    isActive: true,
    exceptionSites: ["a.example", "b.example"],
  });
  const dashboard = settingsDashboard(page, extensionId);
  await dashboard.goto();

  await dashboard.skipInput().fill("news");
  await dashboard.skipAdd().click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(dashboard.skipInput()).toHaveAttribute("aria-invalid", "true");

  await dashboard.skipInput().fill("https://News.example/today?a=1");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await dashboard.skipInput().press("Enter");
  await expect(dashboard.skipInput()).toHaveValue("");
  await expect.poll(sites).toEqual(["a.example", "b.example", "news.example"]);

  // The same website again changes nothing
  await dashboard.skipInput().fill("www.news.example");
  await dashboard.skipAdd().click();
  await expect(dashboard.skipInput()).toHaveValue("");

  await dashboard.siteButton("a.example").click();
  await expect(page.getByText("a.example is checked again.")).toBeVisible();
  await expect.poll(sites).toEqual(["b.example", "news.example"]);

  await dashboard.siteButton("a.example").click();
  await expect(page.getByText("a.example is checked again.")).toHaveCount(0);
  await expect.poll(sites).toEqual(["a.example", "b.example", "news.example"]);
});

test("a link can open the settings at the space", async ({ page, context, extensionId, serviceWorker }) => {
  await stubAccount(context);
  await seedSettings(serviceWorker, { ...signedIn(USER_TOKEN), hasCompletedSetup: true });
  await page.setViewportSize({ width: 900, height: 500 });
  const dashboard = settingsDashboard(page, extensionId);
  await dashboard.goto("#spaces");

  await expect(dashboard.spaces().getByRole("heading")).toBeInViewport();
  await expect(dashboard.statusToggle()).not.toBeInViewport();
});

test("the footer names the version", async ({ page, extensionId }) => {
  const dashboard = settingsDashboard(page, extensionId);
  await dashboard.goto();

  await expect(dashboard.version()).toHaveText(/^Version \d+\.\d+\.\d+$/);
});
