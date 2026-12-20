import { useState } from 'react';
import { clsx } from 'cn/lite';

import { fieldClass } from '@/components/ui/variants';
import { t } from '@/lib/i18n';
import { MenuButton } from './MenuButton';
import { MenuForm } from './MenuForm';

/** The longest note the website takes, too. */
const NOTE_MAX_LENGTH = 250;

/** Where the feedback is: being written, on its way, or refused. Once it is saved, the form is gone. */
export type FeedbackStatus =
  | { state: 'editing' }
  | { state: 'sending' }
  | { state: 'failed'; error: string; alreadyGiven: boolean };

interface FeedbackFormProps {
  isPositive: boolean;
  targetLabel: string;
  reactions: Record<number, string>;
  status: FeedbackStatus;
  /** Sends the answer, with the details or, when skipped, without. */
  onSend: (keyValue: number | null, description: string | null) => void;
  onBack: () => void;
  onClose: () => void;
}

/**
 * Feedback on a closer result: the thumb is the answer, the form asks for details. Skipping them sends
 * the bare answer, as on the website.
 */
export function FeedbackForm({
  isPositive,
  targetLabel,
  reactions,
  status,
  onSend,
  onBack,
  onClose,
}: FeedbackFormProps) {
  const [expected, setExpected] = useState('');
  const [description, setDescription] = useState('');

  const reactionEntries = Object.entries(reactions);
  const sending = status.state === 'sending';
  // The result had feedback before, so there is nothing left to send
  const alreadyGiven = status.state === 'failed' && status.alreadyGiven;

  return (
    <MenuForm
      title={t(isPositive ? 'menu_feedback_title_correct' : 'menu_feedback_title_incorrect')}
      description={t(isPositive ? 'menu_feedback_prompt_correct' : 'menu_feedback_prompt_incorrect').replace(
        '{target}',
        targetLabel
      )}
      error={status.state === 'failed' ? status.error : null}
      onSubmit={() => {
        if (alreadyGiven) onBack();
        else onSend(expected === '' ? null : Number(expected), description.trim() || null);
      }}
      onClose={onClose}
      buttons={
        alreadyGiven ? (
          <MenuButton type="submit">{t('menu_action_back')}</MenuButton>
        ) : (
          <>
            <MenuButton variant="outline" disabled={sending} onClick={(event) => event.isTrusted && onSend(null, null)}>
              {t('menu_action_skip')}
            </MenuButton>
            <MenuButton type="submit" busy={sending}>
              {t('menu_action_save')}
            </MenuButton>
          </>
        )
      }
    >
      {/* What it should have been only makes sense for a wrong result. */}
      {!isPositive && reactionEntries.length > 0 && (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t('menu_feedback_expected_label')}
          <select
            value={expected}
            onChange={(event) => setExpected(event.target.value)}
            disabled={sending || alreadyGiven}
            className={clsx(fieldClass, 'h-9 cursor-pointer font-normal dark:bg-popover')}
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
          disabled={sending || alreadyGiven}
          className={clsx(fieldClass, 'resize-none py-2 font-normal dark:bg-input/30')}
        />
      </label>
    </MenuForm>
  );
}
