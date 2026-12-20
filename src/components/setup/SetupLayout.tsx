import { lazy, Suspense, type ReactNode } from 'react';
import { cn } from 'cn';

import { Progress } from '@/components/ui/progress';
import { useMediaQuery } from '@/hooks/useMediaQuery';

/** The owl scene, fetched only where it shows. */
const SetupScene = lazy(() => import('@/components/illustrations/SetupScene'));

interface SetupLayoutProps {
  /** The faint bar at the top, with its count above the title. */
  progress?: { value: number; label: string };
  /** Puts the content in the middle of its half: for the last page, which looks like an ending. */
  centered?: boolean;
  children: ReactNode;
}

/**
 * The setup's frame, after the website's log-in and sign-up (web-app, src/components/layout/AuthLayout.tsx),
 * to be kept in step with it: the same left edge, the title at the same height on every page, and the owl
 * scene in the right half. The website's logo row is left empty (`pt-14`).
 *
 * On a counted step the content reaches down to the bottom of the page, so its last child (`mt-auto`), the
 * buttons, keeps its place and is only pushed down by long content. On tall screens it ends 40rem below the
 * title, where the buttons still belong to the answers.
 */
export function SetupLayout({ progress, centered = false, children }: SetupLayoutProps) {
  const isWide = useMediaQuery('(min-width: 64rem)');

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      {centered ? (
        <div className="flex flex-col items-center justify-center px-4 py-14 sm:px-6">
          <main className="flex w-full max-w-sm flex-col gap-8 text-center">{children}</main>
        </div>
      ) : (
        <div className="relative flex flex-col px-4 pt-14 sm:px-6 lg:pr-12 lg:pl-[max(1.5rem,calc(100%-34.5rem))]">
          {progress && (
            <Progress
              variant="quiet"
              value={progress.value}
              aria-label={progress.label}
              className="absolute inset-x-0 top-0 *:data-[slot=progress-track]:rounded-none"
            />
          )}
          <main className="flex flex-1 flex-col items-start pt-(--title-top) pb-12 [--title-top:max(2rem,min(calc(25svh-3.5rem),calc(100svh-627px)))]">
            <div
              className={cn(
                'relative flex w-full max-w-sm flex-col gap-8',
                // The page without its logo row (3.5rem) and the space below (3rem)
                progress && 'min-h-[min(calc(100svh-6.5rem-var(--title-top)),40rem)]',
              )}
            >
              {progress && (
                // Hangs above the title, so every title starts at the same place.
                <p
                  aria-live="polite"
                  className="absolute -top-5.5 text-xs text-muted-foreground tabular-nums"
                  data-testid="setup-progress"
                >
                  {progress.label}
                </p>
              )}
              {children}
            </div>
          </main>
        </div>
      )}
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
