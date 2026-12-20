import { useState } from 'react';
import { clsx } from 'cn/lite';
import { CheckIcon, CopyIcon } from 'lucide-react';

import { fieldClass } from '@/components/ui/variants';
import { t } from '@/lib/i18n';
import { requestShare } from '@/lib/messaging/shareMessages';
import { MenuButton } from './MenuButton';
import { MenuForm } from './MenuForm';

/** As on the website: the more careful choice for a link that anyone can open. */
const DEFAULT_DAYS = 1;

interface ShareFormProps {
  predictionId: string;
  targetId: string;
  /** The link already made for this result, shown again instead of making another. */
  existingUrl?: string;
  onShared: (url: string) => void;
  onBack: () => void;
  onClose: () => void;
}

/** Share flow: pick a validity, create a link, then copy it. */
export function ShareForm({ predictionId, targetId, existingUrl, onShared, onBack, onClose }: ShareFormProps) {
  const [expiresIn, setExpiresIn] = useState(DEFAULT_DAYS);
  const [creating, setCreating] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(existingUrl ?? null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCreate = async () => {
    setCreating(true);
    setError(null);
    const response = await requestShare({ predictionId, targetId, expiresIn });
    setCreating(false);
    if (response.success) {
      setShareUrl(response.shareUrl);
      onShared(response.shareUrl);
    } else {
      setError(response.error);
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      /* clipboard unavailable — the URL is shown for manual copy */
    }
  };

  return (
    <MenuForm
      title={t('menu_share_title')}
      description={t('menu_share_prompt')}
      error={error}
      onSubmit={() => void (shareUrl ? handleCopy() : handleCreate())}
      onClose={onClose}
      buttons={
        <>
          <MenuButton variant="outline" onClick={onBack}>
            {t(shareUrl ? 'menu_action_back' : 'menu_action_cancel')}
          </MenuButton>
          <MenuButton type="submit" busy={creating}>
            {shareUrl && (copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />)}
            {t(shareUrl ? (copied ? 'menu_action_copied' : 'menu_action_copy') : 'menu_action_create')}
          </MenuButton>
        </>
      }
    >
      {shareUrl ? (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t('menu_share_ready_prompt')}
          <input
            readOnly
            value={shareUrl}
            onFocus={(event) => event.target.select()}
            className={clsx(fieldClass, 'h-9 font-normal dark:bg-input/30')}
          />
        </label>
      ) : (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t('menu_share_valid_label')}
          <select
            value={expiresIn}
            onChange={(event) => setExpiresIn(Number(event.target.value))}
            disabled={creating}
            className={clsx(fieldClass, 'h-9 cursor-pointer font-normal dark:bg-popover')}
          >
            <option value={1}>{t('menu_share_valid_24h')}</option>
            <option value={3}>{t('menu_share_valid_3d')}</option>
            <option value={7}>{t('menu_share_valid_7d')}</option>
          </select>
        </label>
      )}
    </MenuForm>
  );
}
