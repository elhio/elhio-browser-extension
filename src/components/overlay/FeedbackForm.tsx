import { useState } from 'react';
import { cn } from 'cn';
import { Loader2Icon } from 'lucide-react';

import { buttonVariants, fieldClass } from '@/components/ui/variants';
import { t } from '@/lib/i18n';
import { CloseButton } from './CloseButton';
import { ErrorNote } from './ErrorNote';
import { isFeedbackSettled, type FeedbackStatus } from './feedbackStatus';

/** The longest note the website takes, too. */
const NOTE_MAX_LENGTH = 250;

interface FeedbackFormProps {
  isPositive: boolean;
  targetLabel: string;
  reactions: Record<number, string>;
  status: FeedbackStatus;
  /** Sends the answer, with the details or, when skipped, without. */
  onSend: (keyValue: number | null, description: string | null) => void;
  onClose: () => void;
}

/**
 * Feedback on a closer result: the thumb is the answer, the form asks for details. Skipping them sends
 * the bare answer, as on the website, and the form says what became of it.
 */
export function FeedbackForm({ isPositive, targetLabel, reactions, status, onSend, onClose }: FeedbackFormProps) {
  const [expected, setExpected] = useState('');
  const [description, setDescription] = useState('');

  const prompt = t(isPositive ? 'menu_feedback_prompt_correct' : 'menu_feedback_prompt_incorrect').replace(
    '{target}',
    targetLabel
  );
  const reactionEntries = Object.entries(reactions);
  const sending = status.state === 'sending';

  const handleSend = () => {
    onSend(expected === '' ? null : Number(expected), description.trim() || null);
  };

  if (isFeedbackSettled(status)) {
    return (
      <div className="flex items-start gap-2 p-4">
        <p role="status" className="flex-1 type-body font-medium">
          {status.state === 'failed'
            ? status.error
            : t(
                status.state === 'sent' && !status.mediaKept
                  ? 'menu_feedback_thanks_no_media'
                  : 'menu_feedback_thanks'
              )}
        </p>
        <CloseButton onClick={onClose} className="-mt-1.5 -mr-1.5" />
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-4 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        handleSend();
      }}
    >
      <div className="flex items-start gap-2">
        <div className="flex flex-1 flex-col gap-1">
          <h2 className="type-subheading font-semibold">
            {t(isPositive ? 'menu_feedback_title_correct' : 'menu_feedback_title_incorrect')}
          </h2>
          <p className="type-caption text-muted-foreground">{prompt}</p>
        </div>
        <CloseButton onClick={onClose} className="-mt-1.5 -mr-1.5" />
      </div>

      {/* What it should have been only makes sense for a wrong result. */}
      {!isPositive && reactionEntries.length > 0 && (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t('menu_feedback_expected_label')}
          <select
            value={expected}
            onChange={(event) => setExpected(event.target.value)}
            disabled={sending}
            className={cn(fieldClass, 'h-9 cursor-pointer py-0 font-normal dark:bg-popover')}
          >
            <option value="">{t('menu_feedback_expected_placeholder')}</option>
            {reactionEntries.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t('menu_feedback_description_label')}
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={NOTE_MAX_LENGTH}
          disabled={sending}
          className={cn(fieldClass, 'resize-none font-normal')}
        />
      </label>

      {status.state === 'failed' && <ErrorNote>{status.error}</ErrorNote>}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onSend(null, null)}
          disabled={sending}
          className={cn(buttonVariants({ variant: 'outline' }), 'cursor-pointer')}
        >
          {t('menu_action_skip')}
        </button>
        <button
          type="submit"
          disabled={sending}
          aria-busy={sending}
          className={cn(buttonVariants(), 'flex-1 cursor-pointer')}
        >
          {sending && <Loader2Icon aria-hidden="true" className="animate-spin" />}
          {t('menu_action_save')}
        </button>
      </div>
    </form>
  );
}
