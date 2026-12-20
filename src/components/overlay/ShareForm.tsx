import { useState } from 'react';
import { cn } from 'cn';
import { CheckIcon, CopyIcon, Loader2Icon } from 'lucide-react';

import { buttonVariants, fieldClass } from '@/components/ui/variants';
import { t } from '@/lib/i18n';
import { requestShare } from '@/lib/messaging/shareMessages';
import { CloseButton } from './CloseButton';
import { ErrorNote } from './ErrorNote';

interface ShareFormProps {
  predictionId: string;
  targetId: string;
  /** The link already made for this result, shown again instead of making another. */
  existingUrl?: string;
  onShared: (url: string) => void;
  onClose: () => void;
}

/** Share flow: pick a validity, create a link, then copy it. */
export function ShareForm({ predictionId, targetId, existingUrl, onShared, onClose }: ShareFormProps) {
  const [expiresIn, setExpiresIn] = useState(7);
  const [creating, setCreating] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(existingUrl ?? null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCreate = async () => {
    setCreating(true);
    setError(null);
    const response = await requestShare({ predictionId, targetId, expiresIn });
    if (response.success) {
      setShareUrl(response.shareUrl);
      onShared(response.shareUrl);
    } else {
      setError(response.error);
      setCreating(false);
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

  const busy = creating && !shareUrl;

  return (
    <form
      className="flex flex-col gap-4 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        void (shareUrl ? handleCopy() : handleCreate());
      }}
    >
      <div className="flex items-start gap-2">
        <div className="flex flex-1 flex-col gap-1">
          <h2 className="type-subheading font-semibold">{t('menu_share_title')}</h2>
          <p className="type-caption text-muted-foreground">{t('menu_share_prompt')}</p>
        </div>
        <CloseButton onClick={onClose} className="-mt-1.5 -mr-1.5" />
      </div>

      {shareUrl ? (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t('menu_share_ready_prompt')}
          <input
            readOnly
            value={shareUrl}
            onFocus={(event) => event.target.select()}
            className={cn(fieldClass, 'h-9 py-0 font-normal')}
          />
        </label>
      ) : (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t('menu_share_valid_label')}
          <select
            value={expiresIn}
            onChange={(event) => setExpiresIn(Number(event.target.value))}
            disabled={creating}
            className={cn(fieldClass, 'h-9 cursor-pointer py-0 font-normal dark:bg-popover')}
          >
            <option value={1}>{t('menu_share_valid_24h')}</option>
            <option value={3}>{t('menu_share_valid_3d')}</option>
            <option value={7}>{t('menu_share_valid_7d')}</option>
          </select>
        </label>
      )}

      {error && <ErrorNote>{error}</ErrorNote>}

      <button type="submit" disabled={busy} aria-busy={busy} className={cn(buttonVariants(), 'cursor-pointer')}>
        {busy && <Loader2Icon aria-hidden="true" className="animate-spin" />}
        {shareUrl && (copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />)}
        {t(shareUrl ? (copied ? 'menu_action_copied' : 'menu_action_copy') : 'menu_action_create')}
      </button>
    </form>
  );
}
