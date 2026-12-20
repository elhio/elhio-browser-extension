import { useRef, useState, type MouseEvent } from 'react';

import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';
import { settings, type DetectionAction } from '@/lib/settings';
import type { TargetsState } from '@/lib/detection';
import type { KnownSpace } from '@/lib/account/lastAccount';
import { tokenOwner } from '@/lib/auth/session';
import { checkSpaceEligibility } from '@/lib/verification/eligibility';
import { LoginForm } from '@/components/auth/LoginForm';
import { SetupLayout } from '@/components/setup/SetupLayout';
import { TargetSelectionStep } from '@/components/setup/TargetSelectionStep';
import { ActionSelectionStep } from '@/components/setup/ActionSelectionStep';
import { DetectorSelectionStep } from '@/components/setup/DetectorSelectionStep';
import { VerificatorSelectionStep } from '@/components/setup/VerificatorSelectionStep';
import { DoneStep } from '@/components/setup/DoneStep';

/** The counted steps, in order. The closer check needs an account, so without one there is no choice to make. */
const QUESTIONS = ['targets', 'action', 'check'] as const;
const QUESTIONS_WITH_ACCOUNT = [...QUESTIONS, 'space'] as const;

type Step = 'login' | (typeof QUESTIONS_WITH_ACCOUNT)[number] | 'done';

interface OnboardingWizardProps {
  /** Leaves the setup, which is saved by then. */
  onClose: () => void;
}

export default function OnboardingWizard({ onClose }: OnboardingWizardProps) {
  const [step, setStep] = useState<Step>('login');
  const [token, setToken] = useState<string | null>(null);
  const [hasSkippedAuth, setHasSkippedAuth] = useState(false);
  const [targets, setTargets] = useState<TargetsState>({ aiGenerated: true, violent: true, explicit: true });
  const [detectionAction, setDetectionAction] = useState<DetectionAction>('mark');
  // Without the model, violent and explicit images are hardly ever found, so the full check is suggested.
  const [useDetectorLocalModel, setUseDetectorLocalModel] = useState(true);
  const [verificatorSpace, setVerificatorSpace] = useState<KnownSpace | null>(null);

  const hasTarget = targets.aiGenerated || targets.violent || targets.explicit;
  const isAuthenticated = !!token && !hasSkippedAuth;

  const questions: readonly Step[] = isAuthenticated ? QUESTIONS_WITH_ACCOUNT : QUESTIONS;
  /** Counted from 1; 0 on the log-in and the last page, which aren't questions. */
  const position = questions.indexOf(step) + 1;
  const isLastQuestion = position === questions.length;

  /**
   * Whether the mouse was first pressed on the step now shown. The second half of a double click on "Skip"
   * or "Next" lands on whatever the next step has in that place, and would change a choice unseen.
   */
  const pressedHere = useRef(true);
  const goTo = (next: Step) => {
    pressedHere.current = false;
    setStep(next);
  };

  const notePress = (event: MouseEvent) => {
    if (event.detail <= 1) pressedHere.current = true;
  };
  const dropLeftoverClick = (event: MouseEvent) => {
    if (event.detail <= 1 || pressedHere.current) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const handleBack = () => goTo(questions[position - 2] ?? 'login');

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
      verificatorSpace: isAuthenticated ? (verificatorSpace?.id ?? null) : null,
      hasCompletedSetup: true,
      hasPromptedSetup: true,
      isActive: true,
      exceptionSites: [],
    });
    goTo('done');
  };

  /** A space chosen before, which the new targets leave unsuitable, is chosen no longer. */
  const toggleTarget = (targetId: keyof TargetsState) => {
    const next = { ...targets, [targetId]: !targets[targetId] };
    setTargets(next);
    if (verificatorSpace && !checkSpaceEligibility(verificatorSpace, next).eligible) setVerificatorSpace(null);
  };

  // As on the website, the log-in itself isn't counted, and the bar is full only once the setup is done.
  const progress =
    position > 0
      ? {
          value: (position / (questions.length + 1)) * 100,
          label: t('setup_progress', [String(position), String(questions.length)]),
        }
      : undefined;

  return (
    <SetupLayout progress={progress} centered={step === 'done'}>
      <div className="contents" onMouseDownCapture={notePress} onClickCapture={dropLeftoverClick}>
        {step === 'login' && (
          <LoginForm
            onSuccess={(returnedToken) => {
              setToken(returnedToken);
              setHasSkippedAuth(false);
              goTo('targets');
            }}
            onSkip={() => {
              setHasSkippedAuth(true);
              goTo('targets');
            }}
          />
        )}
        {step === 'targets' && <TargetSelectionStep targets={targets} onToggle={toggleTarget} />}
        {step === 'action' && <ActionSelectionStep action={detectionAction} onSelect={setDetectionAction} />}
        {step === 'check' && (
          <DetectorSelectionStep
            useDetectorLocalModel={useDetectorLocalModel}
            onSelect={setUseDetectorLocalModel}
          />
        )}
        {step === 'space' && token && (
          <VerificatorSelectionStep
            session={tokenOwner(token)}
            selectedSpace={verificatorSpace?.id ?? null}
            targets={targets}
            onSelect={setVerificatorSpace}
          />
        )}
        {step === 'done' && <DoneStep onStart={onClose} />}
        {position > 0 && (
          <div className="mt-auto flex gap-3">
            <Button variant="outline" className="flex-1" onClick={handleBack} data-testid="wizard-back">
              {t('setup_wizard_btn_back')}
            </Button>
            {isLastQuestion ? (
              <Button className="flex-1" onClick={handleFinish} data-testid="wizard-finish">
                {t('setup_wizard_btn_finish')}
              </Button>
            ) : (
              <Button
                className="flex-1"
                onClick={() => goTo(questions[position]!)}
                disabled={!hasTarget}
                data-testid="wizard-next"
              >
                {t('setup_wizard_btn_next')}
              </Button>
            )}
          </div>
        )}
      </div>
    </SetupLayout>
  );
}
