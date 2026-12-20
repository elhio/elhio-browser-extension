import { useEffect, useState, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';

import { SettingsRow, SettingsSection } from './SettingsSection';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { t, type MessageKey } from '@/lib/i18n';
import { settings } from '@/lib/settings';
import { sessionKey } from '@/lib/auth/session';
import type { TargetsState } from '@/lib/detection';
import { fetchUserProfile, fetchUserSpaces, isSessionRejected } from '@/lib/api';
import {
  checkSpaceEligibility,
  formatSpaceDescription,
  type EligibilityReason,
} from '@/lib/verification/eligibility';

const REASON_KEYS: Record<EligibilityReason, MessageKey> = {
  media: 'settings_verification_error_media',
  aiGenerated: 'settings_verification_error_target_ai',
  violent: 'settings_verification_error_target_violent',
  explicit: 'settings_verification_error_target_explicit',
};

export function VerificationSettingsCard() {
  const [verificatorSpace, setVerificatorSpace] = useState<string | null>(null);
  const [targets, setTargets] = useState<TargetsState>({ aiGenerated: true, violent: true, explicit: true });
  // Who is signed in (see `sessionKey`), `null` for nobody, `undefined` until storage answered
  const [session, setSession] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let isMounted = true;

    settings.getValue().then((res) => {
      if (!isMounted) return;
      setVerificatorSpace(res.verificatorSpace);
      setTargets(res.targets);
      setSession(sessionKey(res));
    });

    const unwatch = settings.watch((newSettings) => {
      if (!newSettings || !isMounted) return;
      setVerificatorSpace(newSettings.verificatorSpace);
      setTargets(newSettings.targets);
      setSession(sessionKey(newSettings));
    });

    return () => {
      isMounted = false;
      unwatch();
    };
  }, []);

  const isTokenUsable = !!session;

  const {
    data: user,
    isLoading: isUserLoading,
    isError: isUserError,
    error: userError,
  } = useQuery({
    queryKey: ['userProfile', session],
    queryFn: () => fetchUserProfile(),
    enabled: isTokenUsable,
    staleTime: 1000 * 60 * 10,
  });

  const { data: spaces = [], isLoading: isSpacesLoading, isError: isSpacesError } = useQuery({
    queryKey: ['userSpaces', session, user?.id],
    queryFn: () => fetchUserSpaces(user!.id),
    enabled: isTokenUsable && !!user?.id,
    staleTime: 1000 * 60 * 10,
  });

  // Same split as the account card: only a refused token means the session is over. See
  // `isSessionRejected`
  const isAuthenticated = isTokenUsable && !(isUserError && isSessionRejected(userError));

  // Without the profile there is no id to list spaces with, so the spaces query never runs and the
  // render fell through to "no workspaces found"
  const isUnavailable = isAuthenticated && (isUserError || isSpacesError);

  const isLoading = session === undefined || (isTokenUsable && (isUserLoading || isSpacesLoading));

  const handleSelectSpace = useCallback(async (spaceId: string) => {
    const currentSettings = await settings.getValue();
    const newSelection = currentSettings.verificatorSpace === spaceId ? null : spaceId;

    setVerificatorSpace(newSelection);
    await settings.setValue({ ...currentSettings, verificatorSpace: newSelection });
  }, []);

  const descriptionLabels = {
    and: t('settings_verification_conj_and'),
    mediaImage: t('settings_verification_media_image'),
    mediaVideo: t('settings_verification_media_video'),
    fallbackModel: t('settings_verification_fallback_model'),
    template: t('settings_verification_desc_template'),
    noDescFallback: t('settings_verification_no_desc_fallback'),
  };

  useEffect(() => {
    if (verificatorSpace && spaces.length > 0) {
      const activeSpace = spaces.find(s => s.id === verificatorSpace);
      if (activeSpace) {
        const { eligible } = checkSpaceEligibility(activeSpace, targets);
        if (!eligible) {
          queueMicrotask(() => {
            handleSelectSpace(activeSpace.id);
          });
        }
      }
    }
  }, [spaces, verificatorSpace, targets, handleSelectSpace]);

  return (
    <SettingsSection id="spaces" title={t('settings_verification_title')}>
      {isLoading ? (
        <div className="flex flex-col gap-4 py-2" aria-busy="true">
          {[1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-56" />
            </div>
          ))}
        </div>
      ) : !isAuthenticated ? (
        <p className="py-2 type-body text-muted-foreground" data-testid="verification-login-required">
          {t('settings_verification_login_required')}
        </p>
      ) : isUnavailable ? (
        <p className="py-2 type-body text-muted-foreground" data-testid="verification-unavailable">
          {t('settings_verification_unavailable')}
        </p>
      ) : spaces.length === 0 ? (
        <p className="py-2 type-body text-muted-foreground">{t('settings_verification_no_workspaces')}</p>
      ) : (
        spaces.map((space) => {
          const { eligible, reason } = checkSpaceEligibility(space, targets);

          return (
            <SettingsRow
              key={space.id}
              label={space.name}
              // Why a space can't be chosen matters more than what it does
              description={reason ? t(REASON_KEYS[reason]) : formatSpaceDescription(space, descriptionLabels)}
              muted={!eligible}
              control={(labelling) => (
                // Not a radio: choosing no space at all has to stay possible
                <Checkbox
                  {...labelling}
                  checked={verificatorSpace === space.id}
                  onCheckedChange={() => handleSelectSpace(space.id)}
                  disabled={!eligible}
                />
              )}
            />
          );
        })
      )}
    </SettingsSection>
  );
}
