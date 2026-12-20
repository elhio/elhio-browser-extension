import type { Worker } from "@playwright/test";
import { test, expect, WEBSITE_ORIGIN, WEBSITE_STUB_HTML } from "./fixtures";

/** `chrome` as seen inside the extension service worker. */
declare const chrome: {
  storage: { local: { get(key: string): Promise<Record<string, unknown>> } };
};

/** What the toolbar icon was last set for. It is stored only after the browser took the icon. */
const iconScheme = (worker: Worker) =>
  worker.evaluate(async () => (await chrome.storage.local.get("lastColorScheme")).lastColorScheme);

test("the toolbar icon follows light and dark while a page is open", async ({
  page,
  context,
  serviceWorker,
}) => {
  await context.route(`${WEBSITE_ORIGIN}/**`, (route) =>
    route.fulfill({ contentType: "text/html", body: WEBSITE_STUB_HTML })
  );

  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(WEBSITE_ORIGIN);
  await expect.poll(() => iconScheme(serviceWorker)).toBe("dark");

  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => iconScheme(serviceWorker)).toBe("light");
});
