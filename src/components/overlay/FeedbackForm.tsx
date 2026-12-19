import { useState } from 'react';
import { LuLoaderCircle, LuX } from 'react-icons/lu';

import { t } from '@/lib/i18n';
import { isFeedbackSettled, type FeedbackStatus } from './feedbackStatus';

const FIELD_CLASS =
  'w-full rounded-md border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-teal-500 focus:outline-none dark:border-gray-700 dark:bg-[#1a1a1a] dark:text-gray-100';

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

  const closeRow = (
    <div className="flex justify-end px-2 pt-2">
      <button
        type="button"
        aria-label={t('menu_close')}
        onClick={onClose}
        className="cursor-pointer px-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
      >
        <LuX size={16} />
      </button>
    </div>
  );

  if (isFeedbackSettled(status)) {
    return (
      <>
        {closeRow}
        <p role="status" className="px-4 pb-4 pt-1 text-sm font-bold text-gray-900 dark:text-gray-100">
          {status.state === 'failed'
            ? status.error
            : t(
                status.state === 'sent' && !status.mediaKept
                  ? 'menu_feedback_thanks_no_media'
                  : 'menu_feedback_thanks'
              )}
        </p>
      </>
    );
  }

  return (
    <>
      {closeRow}

      <div className="px-4 pb-4 pt-1">
        <p className="text-sm font-bold text-gray-900 dark:text-gray-100">
          {t(isPositive ? 'menu_feedback_title_correct' : 'menu_feedback_title_incorrect')}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-gray-600 dark:text-gray-400">{prompt}</p>

        {/* What it should have been only makes sense for a wrong result. */}
        {!isPositive && reactionEntries.length > 0 && (
          <label className="mt-4 block text-xs font-medium text-gray-700 dark:text-gray-300">
            {t('menu_feedback_expected_label')}
            <select
              value={expected}
              onChange={(event) => setExpected(event.target.value)}
              disabled={sending}
              className={`mt-1 cursor-pointer ${FIELD_CLASS}`}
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

        <label className="mt-3 block text-xs font-medium text-gray-700 dark:text-gray-300">
          {t('menu_feedback_description_label')}
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            maxLength={NOTE_MAX_LENGTH}
            disabled={sending}
            className={`mt-1 resize-none ${FIELD_CLASS}`}
          />
        </label>

        {status.state === 'failed' && (
          <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">
            ⚠ {status.error}
          </p>
        )}
      </div>

      <div className="flex gap-2 border-t border-gray-200 p-3 dark:border-gray-700">
        <button
          type="button"
          onClick={() => onSend(null, null)}
          disabled={sending}
          className="cursor-pointer rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors enabled:hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-70 dark:border-gray-700 dark:text-gray-200 dark:enabled:hover:bg-gray-800"
        >
          {t('menu_action_skip')}
        </button>
        <button
          type="button"
          onClick={handleSend}
          disabled={sending}
          aria-busy={sending}
          className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-md bg-teal-600 px-4 py-2 text-sm font-medium text-white transition-colors enabled:hover:bg-teal-700 focus:outline-none disabled:cursor-not-allowed disabled:opacity-70"
        >
          {sending && <LuLoaderCircle size={16} aria-hidden="true" className="animate-spin" />}
          {t('menu_action_save')}
        </button>
      </div>
    </>
  );
}
