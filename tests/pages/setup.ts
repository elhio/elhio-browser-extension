import type { Page } from "@playwright/test";

/**
 * Thin page object for the onboarding wizard (setup.html). Buttons are located by the
 * `data-testid` hooks added to the wizard/login/card components, so selectors are
 * independent of the display locale.
 */
export function setupWizard(page: Page, extensionId: string) {
  return {
    goto: () => page.goto(`chrome-extension://${extensionId}/setup.html`),

    // Step 1 — login
    loginWebsiteButton: () => page.getByTestId("login-website"),
    skipButton: () => page.getByTestId("login-skip"),
    skipLogin: () => page.getByTestId("login-skip").click(),

    // The frame around every step
    title: () => page.getByRole("heading", { level: 1 }),
    progress: () => page.getByTestId("setup-progress"),

    // Step 2 — targets (CheckboxCard -> checkbox-<targetId>)
    targetCheckbox: (targetId: "aiGenerated" | "violent" | "explicit") =>
      page.getByTestId(`checkbox-${targetId}`),

    // Step 3 — action (radio-<action>)
    actionRadio: (action: "mark" | "blur" | "hide") => page.getByTestId(`radio-${action}`),

    // Step 4 — the check on the device
    checkRadio: (check: "full" | "quick") => page.getByTestId(`radio-${check}`),

    // Step 5, with an account only — the space for closer checks
    noSpaceRadio: () => page.getByTestId("radio-no-space"),
    spaceRadio: (id: string) => page.getByTestId(`radio-${id}`),

    // The closing page
    startButton: () => page.getByTestId("wizard-start"),

    // Navigation
    backButton: () => page.getByTestId("wizard-back"),
    next: () => page.getByTestId("wizard-next").click(),
    back: () => page.getByTestId("wizard-back").click(),
    finish: () => page.getByTestId("wizard-finish").click(),
  };
}
