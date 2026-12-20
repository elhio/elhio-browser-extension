import { lazy, Suspense, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { t } from '@/lib/i18n';
import { settings, type DetectionAction } from '@/lib/settings';
import type { TargetsState } from '@/lib/detection';
import { LoginForm } from '@/components/auth/LoginForm';
import { TargetSelectionStep } from '@/components/setup/TargetSelectionStep';
import { ActionSelectionStep } from '@/components/setup/ActionSelectionStep';
import { DetectorSelectionStep } from '@/components/setup/DetectorSelectionStep';
import { VerificatorSelectionStep } from '@/components/setup/VerificatorSelectionStep';
import { SummaryStep } from '@/components/setup/SummaryStep';

/** The owl scene, fetched only where it shows. */
const SetupScene = lazy(() => import('@/components/illustrations/SetupScene'));

const STEPS = 6;

interface OnboardingWizardProps {
  onComplete: () => void;
}

export default function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  const isWide = useMediaQuery('(min-width: 64rem)');
  const [step, setStep] = useState(1);
  const [token, setToken] = useState<string | null>(null);
  const [hasSkippedAuth, setHasSkippedAuth] = useState(false);
  const [targets, setTargets] = useState<TargetsState>({ aiGenerated: true, violent: true, explicit: true});
  const [detectionAction, setDetectionAction] = useState<DetectionAction>('mark');
  const [useDetectorLocalModel, setUseDetectorLocalModel] = useState(false);
  const [verificatorSpace, setVerificatorSpace] = useState<string | null>(null);

  const isStep2Valid = targets.aiGenerated || targets.violent || targets.explicit;
  const isAuthenticated = !!token && !hasSkippedAuth;

  const handleNext = () => setStep((prev) => prev + 1);
  const handleBack = () => setStep((prev) => prev - 1);

  const handleFinish = async () => {
    const current = await settings.getValue();
    const session = isAuthenticated
      ? {
          token: current.token,
          refreshToken: current.refreshToken,
          tokenExpiresAt: current.tokenExpiresAt,
          isLoggedIn: !!current.refreshToken,
        }
      : { token: null, refreshToken: null, tokenExpiresAt: null, isLoggedIn: false };
    await settings.setValue({
      ...session,
      targets,
      detectionAction,
      useDetectorLocalModel,
      verificatorSpace: isAuthenticated ? verificatorSpace : null,
      hasCompletedSetup: true,
      hasPromptedSetup: true,
      isActive: true,
      exceptionSites: []
    });
    onComplete();
    window.close();
  };

  const toggleTarget = (targetId: keyof typeof targets) => {
    setTargets((prev) => ({
      ...prev,
      [targetId]: !prev[targetId],
    }));
  };

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="relative flex items-center justify-center px-6 py-12">
        <Progress
          value={((step - 1) / (STEPS - 1)) * 100}
          aria-label={t('page_title_setup')}
          className="absolute inset-x-0 top-0 *:data-[slot=progress-track]:rounded-none"
        />
        <div className="flex w-full max-w-sm flex-col gap-8">
            {/* Step 1: Authentication Form */}
            {step === 1 && (
              <LoginForm
                  onSuccess={(returnedToken) => {
                    setToken(returnedToken);
                    setHasSkippedAuth(false);
                    handleNext();
                  }}
                  onSkip={() => {
                    setHasSkippedAuth(true);
                    handleNext();
                  }}
                />
            )}
            {/* Step 2: Target Selection */}
            {step === 2 && (
              <TargetSelectionStep targets={targets} onToggle={toggleTarget} />
            )}
            {/* Step 3: Detection Action */}
            {step === 3 && (
              <ActionSelectionStep
                action={detectionAction}
                onSelect={setDetectionAction}
              />
            )}
            {/* Step 4: Default Detector */}
            {step === 4 && (
              <DetectorSelectionStep
                useDetectorLocalModel={useDetectorLocalModel}
                onToggle={() => setUseDetectorLocalModel(!useDetectorLocalModel)}
              />
            )}
            {/* Step 5: Advanced Verificator */}
            {step === 5 && (
              <VerificatorSelectionStep
                token={token}
                isAuthenticated={isAuthenticated}
                selectedSpace={verificatorSpace}
                targets={targets}
                onSelect={setVerificatorSpace}
              />
            )}
            {/* Step 6: Summary */}
            {step === 6 && (
              <SummaryStep
                token={token}
                isAuthenticated={isAuthenticated}
                targets={targets}
                detectionAction={detectionAction}
                useDetectorLocalModel={useDetectorLocalModel}
                verificatorSpace={verificatorSpace}
              />
            )}
          {step > 1 && (
            <div className="flex items-center justify-between">
              <Button variant="outline" onClick={handleBack} data-testid="wizard-back">
                {t('setup_wizard_btn_back')}
              </Button>
              {step < STEPS ? (
                <Button onClick={handleNext} disabled={step === 2 && !isStep2Valid} data-testid="wizard-next">
                  {/* Choosing a space is optional, and the button says so */}
                  {t(step === 5 && !verificatorSpace ? 'setup_wizard_btn_skip' : 'setup_wizard_btn_next')}
                </Button>
              ) : (
                <Button onClick={handleFinish} data-testid="wizard-finish">
                  {t('setup_wizard_btn_finish')}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="relative hidden bg-scene-sky lg:block">
        <div className="sticky top-0 h-svh overflow-hidden">
          {isWide && (
            <Suspense>
              <SetupScene />
            </Suspense>
          )}
        </div>
      </div>
    </div>
  );
}
