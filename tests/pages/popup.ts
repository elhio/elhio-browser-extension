import type { Page } from "@playwright/test";

/** `chrome` as seen inside the popup. */
declare const chrome: {
  tabs: {
    query(query: object): Promise<{ id?: number }[]>;
    sendMessage(tabId: number, message: unknown): Promise<unknown>;
    reload(tabId: number): Promise<void>;
  };
};

/** Thin page object for the popup menu (popup.html). */
export function popup(page: Page, extensionId: string) {
  const goto = () => page.goto(`chrome-extension://${extensionId}/popup.html`);

  return {
    goto,

    /**
     * Opens the popup over the website at `url`, which has to be open in another tab. A spec opens the
     * popup as a page of its own, so the tab it would find by itself is its own.
     *
     * @param stats - Counts the website reports, instead of its content script's
     * @param silentUntilReload - Lets the website not answer before it is reloaded
     */
    gotoOver: async (
      url: string,
      options: { stats?: { checked: number; flagged: number }; silentUntilReload?: boolean } = {}
    ) => {
      await page.addInitScript(
        ([site, { stats, silentUntilReload }]) => {
          if (location.pathname !== "/popup.html") return;
          const { query, sendMessage, reload } = chrome.tabs;
          let isSilent = silentUntilReload;
          chrome.tabs.query = () => query({ url: `${site}*` });
          chrome.tabs.sendMessage = (tabId, message) => {
            if (isSilent) return Promise.reject(new Error("Receiving end does not exist."));
            return stats ? Promise.resolve(stats) : sendMessage(tabId, message);
          };
          chrome.tabs.reload = (tabId) => {
            isSilent = false;
            return reload(tabId);
          };
        },
        [url, options] as const
      );
      await goto();
    },

    status: () => page.getByTestId("popup-status"),
    statusDetail: () => page.getByTestId("popup-status-detail"),
    statusToggle: () => page.getByTestId("popup-status-toggle"),
    toggleStatus: () => page.getByTestId("popup-status-toggle").click(),

    openTargets: () => page.getByTestId("popup-targets-summary").click(),
    selectTarget: (target: "aiGenerated" | "violent" | "explicit") =>
      page.getByTestId(`popup-target-${target}`).click(),

    openHandling: () => page.getByTestId("popup-handling-summary").click(),
    selectAction: (action: "mark" | "blur" | "hide") =>
      page.getByTestId(`popup-action-${action}`).click(),

    openCheck: () => page.getByTestId("popup-check-summary").click(),
    selectCheck: (check: "full" | "quick") => page.getByTestId(`popup-check-${check}`).click(),

    spaceField: () => page.getByTestId("popup-space-summary"),
    spaceOption: (id: string) => page.getByTestId(`popup-space-${id}`),
    fieldNote: () => page.getByTestId("popup-field-note"),

    logIn: () => page.getByTestId("log-in"),
    userMenu: () => page.getByTestId("user-menu"),
    userName: () => page.getByTestId("user-menu-name"),
    tokens: () => page.getByTestId("user-menu-tokens"),
    logOut: () => page.getByTestId("user-menu-log-out"),

    skip: () => page.getByTestId("popup-skip"),
    reload: () => page.getByTestId("popup-reload"),
    openSettings: () => page.getByTestId("popup-open-settings").click(),
  };
}
