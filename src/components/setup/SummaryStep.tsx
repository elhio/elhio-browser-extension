import { useQuery } from '@tanstack/react-query';

import { t, type MessageKey } from '@/lib/i18n';
import type { TargetsState } from '@/lib/detection';
import type { DetectionAction } from '@/lib/settings';
import { fetchUserProfile, fetchUserSpaces } from '@/lib/api';
import { SetupStep } from './SetupStep';

const ACTION_LABEL_KEYS: Record<DetectionAction, MessageKey> = {
  mark: 'setup_action_mark_title',
  blur: 'setup_action_blur_title',
  hide: 'setup_action_hide_title',
};

interface SummaryStepProps {
  token: string | null | undefined;
  isAuthenticated: boolean;
  targets: TargetsState;
  detectionAction: DetectionAction;
  useDetectorLocalModel: boolean;
  verificatorSpace: string | null;
}

export function SummaryStep({
  token,
  isAuthenticated,
  targets,
  detectionAction,
  useDetectorLocalModel,
  verificatorSpace,
}: SummaryStepProps) {
  const { data: user, isLoading: isUserLoading, isError: isUserError } = useQuery({
    queryKey: ['userProfile', token],
    queryFn: () => fetchUserProfile(),
    enabled: !!token && isAuthenticated,
    staleTime: 1000 * 60 * 10,
  });

  const { data: spaces = [], isLoading: isSpacesLoading } = useQuery({
    queryKey: ['userSpaces', token, user?.id],
    queryFn: () => fetchUserSpaces(user!.id),
    enabled: !!token && !!user?.id && isAuthenticated,
    staleTime: 1000 * 60 * 10,
  });

  const getTargetsString = () => {
    const selected = [];
    if (targets.aiGenerated) selected.push(t('setup_summary_target_ai'));
    if (targets.violent) selected.push(t('setup_summary_target_violent'));
    if (targets.explicit) selected.push(t('setup_summary_target_explicit'));
    return selected.join(', ');
  };

  let userName = '...';
  let spaceName = '...';

  if (!isAuthenticated || !token) {
    userName = t('setup_summary_skipped');
    spaceName = t('setup_summary_skipped');
  } else if (isUserError) {
    userName = t('setup_summary_error');
    spaceName = t('setup_summary_error');
  } else if (!isUserLoading && !isSpacesLoading) {
    userName = user?.full_name || t('settings_account_fallback_name');

    if (!verificatorSpace) {
      spaceName = t('setup_summary_skipped');
    } else {
      const selected = spaces.find((s) => s.id === verificatorSpace);
      spaceName = selected ? selected.name : t('setup_summary_unknown_space');
    }
  }

  const rows = [
    [t('setup_summary_account'), userName],
    [t('setup_summary_targets'), getTargetsString()],
    [t('setup_summary_action'), t(ACTION_LABEL_KEYS[detectionAction])],
    [
      t('setup_summary_default_detection'),
      t(useDetectorLocalModel ? 'setup_summary_metadata_lens' : 'setup_summary_metadata_only'),
    ],
    [t('setup_summary_advanced_verification'), spaceName],
  ];

  return (
    <SetupStep title={t('setup_summary_heading')} description={t('setup_summary_subheading')}>
      <dl className="flex flex-col divide-y">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0">
            <dt className="type-caption text-muted-foreground">{label}</dt>
            <dd className="type-body font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </SetupStep>
  );
}
