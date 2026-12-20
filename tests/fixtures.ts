import { test as base, chromium, type BrowserContext, type Page, type Worker } from "@playwright/test";
import path from "path";

/** The production build the fixture loads as an unpacked extension. Run `wxt build` first. */
const pathToExtension = path.resolve(".output/chrome-mv3");

/** Minimal mirror of the extension's Settings shape (see src/lib/settings/store.ts). */
export interface Settings {
  token: string | null;
  refreshToken: string | null;
  tokenExpiresAt: number | null;
  isLoggedIn: boolean;
  targets: { aiGenerated: boolean; violent: boolean; explicit: boolean };
  detectionAction: "mark" | "blur" | "hide";
  useDetectorLocalModel: boolean;
  verificatorSpace: string | null;
  hasCompletedSetup: boolean;
  hasPromptedSetup: boolean;
  isActive: boolean;
  exceptionSites: string[];
}

/** Matches `defaultSettings` in the extension so seeded state renders like a real install. */
export const defaultSettings: Settings = {
  token: null,
  refreshToken: null,
  tokenExpiresAt: null,
  isLoggedIn: false,
  targets: { aiGenerated: true, violent: true, explicit: true },
  detectionAction: "mark",
  useDetectorLocalModel: false,
  verificatorSpace: null,
  hasCompletedSetup: false,
  hasPromptedSetup: false,
  isActive: true,
  exceptionSites: [],
};

/** `chrome` as seen inside the extension service worker (where the storage callbacks run). */
declare const chrome: {
  storage: {
    local: {
      get(keys: string): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
    };
  };
  tabs: {
    query(query: { url: string }): Promise<{ id?: number }[]>;
    remove(tabIds: number[]): Promise<void>;
  };
  runtime: { getURL(path: string): string };
};

/**
 * Waits out the background's one-time install handling, then closes the wizard tab it opened.
 */
async function settleInstall(worker: Worker): Promise<void> {
  await expect(async () =>
    expect((await readSettings(worker))?.hasPromptedSetup).toBe(true)
  ).toPass({ timeout: 10_000 });
  await worker.evaluate(async () => {
    const tabs = await chrome.tabs.query({ url: chrome.runtime.getURL("/setup.html") });
    await chrome.tabs.remove(tabs.flatMap((tab) => (tab.id === undefined ? [] : [tab.id])));
  });
}

export const test = base.extend<{
  context: BrowserContext;
  extensionId: string;
  serviceWorker: Worker;
}>({
  context: async ({}, use) => {
    // Extensions require a headed, persistent context; Chromium is the only supported target.
    const context = await chromium.launchPersistentContext("", {
      headless: false,
      args: [
        `--disable-extensions-except=${pathToExtension}`,
        `--load-extension=${pathToExtension}`,
      ],
    });
    await use(context);
    await context.close();
  },
  serviceWorker: async ({ context }, use) => {
    let [worker] = context.serviceWorkers();
    if (!worker) worker = await context.waitForEvent("serviceworker");
    await settleInstall(worker);
    await use(worker);
  },
  extensionId: async ({ serviceWorker }, use) => {
    // chrome-extension://<id>/background.js -> the id is the URL host.
    const extensionId = new URL(serviceWorker.url()).host;
    await use(extensionId);
  },
});

export const expect = test.expect;

/**
 * The version of the settings item the extension migrates to (`version` in src/lib/settings/store.ts).
 * A seed written without it reads as 0.0.3's settings, and the first extension page to load migrates
 * it, which ends the session the spec just seeded.
 */
const SETTINGS_VERSION = 2;

/** A session whose access token has ten minutes left, so no renewal goes out before the spec's own. */
export function signedIn(token = "e2e-test-token"): Pick<
  Settings,
  "token" | "refreshToken" | "tokenExpiresAt" | "isLoggedIn"
> {
  return {
    token,
    refreshToken: "rt_e2e",
    tokenExpiresAt: Date.now() + 10 * 60 * 1000,
    isLoggedIn: true,
  };
}

/** Writes a full Settings object (defaults + overrides) into the extension's storage. */
export async function seedSettings(
  serviceWorker: Worker,
  overrides: Partial<Settings> = {}
): Promise<void> {
  const value: Settings = { ...defaultSettings, ...overrides };
  await serviceWorker.evaluate(
    ([settings, version]) =>
      chrome.storage.local.set({ settings, settings$: { v: version } }),
    [value, SETTINGS_VERSION] as const
  );
}

/** Reads the extension's current Settings back out of storage. */
export async function readSettings(serviceWorker: Worker): Promise<Settings> {
  const value = await serviceWorker.evaluate(() =>
    chrome.storage.local.get("settings").then((result) => result.settings)
  );
  return value as Settings;
}

/**
 * The origin the extension was *built* to trust, taken from the same `VITE_WEBSITE_URL` that got
 * baked into the content script (playwright.config.ts pulls it in via `dotenv/config`). Reading it
 * here rather than hard-coding localhost keeps the specs honest against both a local production
 * `.env` and CI's `.env.example`; requests to it are stubbed, so the real site is never hit.
 */
export const WEBSITE_ORIGIN = new URL(
  process.env.VITE_WEBSITE_URL || "http://localhost:5173"
).origin;

/**
 * The API origin the extension was *built* against, read from the same `VITE_API_URL` Vite baked in.
 * Derived rather than hard-coded for the reason `WEBSITE_ORIGIN` is: a spec pinned to localhost
 * passes against `.env.example` and then quietly stops stubbing anything against a real `.env`.
 */
export const API_ORIGIN = new URL(
  process.env.VITE_API_URL || "http://localhost:8000"
).origin;

/** A stand-in for the real site, served on whichever origin a spec routes. */
export const WEBSITE_STUB_HTML = `<!doctype html><html><body>website stub</body></html>`;

/** A token that names its user, as the API's do: what is remembered is kept for that user only. */
export const USER_TOKEN = ["{}", '{"sub":"u1"}', "s"].map((part) => btoa(part).replace(/=+$/, "")).join(".");

const ALL_TARGETS = ["AI-Generated", "Violent", "Explicit"];
const ANSWERS: Record<string, unknown> = {
  "/users/me": { id: "u1", name: "ada", full_name: "Ada Lovelace", active_plan_name: "Individual", is_restricted: false },
  "/users/me/usage": { base_tokens: 50000, purchased_tokens: 0, rewarded_tokens: 0, consumed_tokens: 12480 },
  "/users/me/subscription": { plan_name: "Individual", allow_bundle_purchases: true },
  "/spaces": {
    data: [
      { id: "s1", name: "Default", enabled_media: ["image"], enabled_target_names: ALL_TARGETS },
      { id: "s2", name: "Press desk", enabled_media: ["image"], enabled_target_names: ["AI-Generated"] },
    ],
    count: 2,
  },
};

/** Answers for an account with two spaces, of which the second only looks for AI. */
export async function stubAccount(context: BrowserContext): Promise<void> {
  await context.route(`${API_ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/v1", "");
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(ANSWERS[path] ?? {}) });
  });
}

/**
 * Notes every state the page's switches and radio buttons are drawn in, and every movement of them.
 *
 * @returns Reads what was noted: the states as a row of `true` and `false`, and `moves`
 */
export async function recordSwitches(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    const controls = "[role=switch], [role=radio]";
    const note = () => {
      const states = [...document.querySelectorAll(controls)].map((node) => node.getAttribute("aria-checked")).join(" ");
      if (states && seen.at(-1) !== states) seen.push(states);
    };
    new MutationObserver(note).observe(document, { childList: true, subtree: true, attributes: true });
    addEventListener("transitionrun", (event) => {
      if ((event.target as Element).closest(controls)) seen.push("moves");
    });
  });
  return () => page.evaluate(() => (window as unknown as { seen: string[] }).seen);
}
