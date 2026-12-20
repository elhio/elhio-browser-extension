import type { MessageKey } from '@/lib/i18n';
import type { DetectionCategory } from '@/lib/detection';

/** i18n key for each detection category's short tab/target label. */
export const TAB_LABEL_KEYS: Record<DetectionCategory, MessageKey> = {
  aiGenerated: 'badge_category_ai',
  violent: 'badge_category_violent',
  explicit: 'badge_category_explicit',
};

/** The one panel the tabs switch between. */
export const PANEL_ID = 'elhio-panel';

export const tabId = (category: DetectionCategory): string => `elhio-tab-${category}`;
