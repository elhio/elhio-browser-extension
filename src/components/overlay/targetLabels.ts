import type { DetectionCategory } from '@/lib/detection';

/** The one panel the tabs switch between. */
export const PANEL_ID = 'elhio-panel';

/** The id of a target's tab, which the panel names as its label. */
export const tabId = (category: DetectionCategory): string => `elhio-tab-${category}`;
