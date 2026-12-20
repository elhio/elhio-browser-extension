import { test, expect, readSettings } from "./fixtures";
import { setupWizard } from "./pages/setup";

test("completing the wizard (skip login) persists the chosen settings", async ({
  page,
  extensionId,
  serviceWorker,
}) => {
  const wizard = setupWizard(page, extensionId);
  await wizard.goto();

  // Step 1: skip the account link.
  await expect(wizard.loginWebsiteButton()).toBeVisible();
  await wizard.skipLogin();

  // Step 2: targets — turn "explicit" off, leave AI + violent on, then continue.
  await expect(wizard.targetCheckbox("aiGenerated")).toBeChecked();
  await wizard.targetCheckbox("explicit").uncheck();
  await wizard.next();

  // Step 3: action — choose "blur".
  await wizard.actionRadio("blur").check();
  await wizard.next();

  // Step 4: the check on the device — the full one is suggested. Without an account it is the last step.
  await expect(wizard.checkRadio("full")).toBeChecked();
  await wizard.finish();
  await expect(wizard.startButton()).toBeVisible();

  await expect
    .poll(() => readSettings(serviceWorker).then((s) => s.hasCompletedSetup))
    .toBe(true);

  const settings = await readSettings(serviceWorker);
  expect(settings.isLoggedIn).toBe(false);
  expect(settings.detectionAction).toBe("blur");
  expect(settings.useDetectorLocalModel).toBe(true);
  expect(settings.targets).toEqual({ aiGenerated: true, violent: true, explicit: false });
});

/** The log-in page and the steps share the website's frame, so nothing may jump between them. */
test("title and buttons stay in place until the closing page", async ({ page, extensionId }) => {
  const wizard = setupWizard(page, extensionId);
  await page.setViewportSize({ width: 1440, height: 900 });
  await wizard.goto();

  // Where the website's log-in page has its title (web-app, AuthLayout.tsx).
  const place = { x: 168, y: 225 };
  await expect(wizard.loginWebsiteButton()).toBeVisible();
  expect(await wizard.title().boundingBox()).toMatchObject(place);
  // Like the website's, the log-in itself isn't counted.
  await expect(wizard.progress()).toHaveCount(0);

  await wizard.skipLogin();
  for (let step = 1; step <= 3; step++) {
    await expect(wizard.progress()).toContainText(String(step));
    expect(await wizard.title().boundingBox()).toMatchObject(place);
    expect(await wizard.backButton().boundingBox()).toMatchObject({ x: 168, y: 816 });
    if (step < 3) await wizard.next();
  }

  await wizard.finish();
  await expect(wizard.startButton()).toBeVisible();
  await expect(wizard.progress()).toHaveCount(0);
  await expect(wizard.title()).toBeFocused();
});

/** On a short window the content is longer than the page: the buttons move down and stay reachable. */
test("long content pushes the buttons down", async ({ page, extensionId }) => {
  const wizard = setupWizard(page, extensionId);
  await page.setViewportSize({ width: 1280, height: 400 });
  await wizard.goto();
  await wizard.skipLogin();

  const last = (await wizard.targetCheckbox("explicit").boundingBox())!;
  const button = (await wizard.backButton().boundingBox())!;
  expect(button.y).toBeGreaterThan(last.y + last.height);
  expect(button.y).toBeGreaterThan(400);

  await wizard.next();
  await expect(wizard.actionRadio("mark")).toBeChecked();
});

test("starting to browse closes the setup, and keeps the window when it is the only tab", async ({
  page,
  context,
  extensionId,
}) => {
  const wizard = setupWizard(page, extensionId);
  await wizard.goto();
  await Promise.all(context.pages().filter((other) => other !== page).map((other) => other.close()));

  await wizard.skipLogin();
  await wizard.next();
  await wizard.next();
  await wizard.finish();

  const [emptyTab] = await Promise.all([
    context.waitForEvent("page"),
    page.waitForEvent("close"),
    wizard.startButton().click(),
  ]);
  expect(emptyTab.isClosed()).toBe(false);
});

test("opening the settings before the setup leads to the setup", async ({ page, extensionId }) => {
  await page.goto(`chrome-extension://${extensionId}/options.html`);

  await expect(page).toHaveURL(/\/setup\.html$/);
  await expect(setupWizard(page, extensionId).loginWebsiteButton()).toBeVisible();
});

/** The first choice of the next step appears where "Skip" was. */
test("double-clicking Skip doesn't change a choice on the next step", async ({ page, extensionId }) => {
  const wizard = setupWizard(page, extensionId);
  await page.setViewportSize({ width: 1440, height: 900 });
  await wizard.goto();

  await wizard.skipButton().dblclick();

  for (const id of ["aiGenerated", "violent", "explicit"] as const) {
    await expect(wizard.targetCheckbox(id)).toBeChecked();
  }
});
