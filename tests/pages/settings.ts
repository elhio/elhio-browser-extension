import type { Page } from "@playwright/test";

/** Thin page object for the settings page (options.html, when setup is complete). */
export function settingsDashboard(page: Page, extensionId: string) {
  return {
    goto: (hash = "") => page.goto(`chrome-extension://${extensionId}/options.html${hash}`),

    logIn: () => page.getByTestId("log-in"),
    userMenu: () => page.getByTestId("user-menu"),
    userName: () => page.getByTestId("user-menu-name"),
    userRetry: () => page.getByTestId("user-menu-retry"),
    logOut: () => page.getByTestId("user-menu-log-out"),

    statusToggle: () => page.getByTestId("settings-status-toggle"),
    toggleStatus: () => page.getByTestId("settings-status-toggle").click(),

    targetSwitch: (target: "aiGenerated" | "violent" | "explicit") =>
      page.getByTestId(`settings-target-${target}`),

    actionRadio: (action: "mark" | "blur" | "hide") => page.getByTestId(`settings-action-${action}`),
    selectAction: (action: "mark" | "blur" | "hide") =>
      page.getByTestId(`settings-action-${action}`).check(),

    checkRadio: (check: "full" | "quick") => page.getByTestId(`settings-check-${check}`),

    spaces: () => page.locator("#spaces"),
    spaceRadio: (id: string) => page.getByTestId(`settings-space-${id}`),
    spaceLogInNote: () => page.getByTestId("settings-space-login-note"),
    spaceRetry: () => page.getByTestId("settings-space-retry"),

    skipInput: () => page.getByTestId("settings-skip-input"),
    skipAdd: () => page.getByTestId("settings-skip-add"),
    /** Takes the website off the list, or puts it back right after. */
    siteButton: (site: string) => page.getByTestId(`settings-site-${site}`),

    version: () => page.getByTestId("settings-version"),
  };
}
