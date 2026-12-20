import { useEffect, useState } from 'react';

import OnboardingWizard from '@/components/setup/OnboardingWizard';
import SettingsDashboard from './SettingsDashboard';
import { Spinner } from '@/components/ui/spinner';
import { settings } from '@/lib/settings/store';
import { OpenInApp } from '@/components/app/OpenInApp';
import { APP_SETTINGS_URL, APP_SETUP_URL } from '@/lib/native/nativeApplication';

export default function OptionsApp() {
  const [isSetupComplete, setIsSetupComplete] = useState<boolean | null>(null);

  useEffect(() => {
    settings.getValue().then((currentSettings) => {
      setIsSetupComplete(currentSettings.hasCompletedSetup);
    });

    const unwatch = settings.watch((newSettings) => {
      if (newSettings) setIsSetupComplete(newSettings.hasCompletedSetup);
    });

    return () => unwatch();
  }, []);

  if (isSetupComplete === null) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <Spinner className="size-6 text-muted-foreground" />
      </div>
    );
  }

  const page = isSetupComplete ? (
    <SettingsDashboard/>
  ) : (
    <OnboardingWizard onComplete={() => setIsSetupComplete(true)} />
  );

  // On Safari, the settings and the setup live in the Elhio app
  if (import.meta.env.SAFARI) {
    return (
      <OpenInApp
        url={isSetupComplete ? APP_SETTINGS_URL : APP_SETUP_URL}
        page={isSetupComplete ? 'settings' : 'setup'}
      >
        {page}
      </OpenInApp>
    );
  }
  return page;
}