import type { ReactNode } from 'react';

interface SetupStepProps {
  title: string;
  /** Only where the title and the answers can't say it. */
  description?: string;
  children: ReactNode;
}

/** What every page of the setup shares: a title and its answers, in the website's sizes. */
export function SetupStep({ title, description, children }: SetupStepProps) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1 className="type-display">{title}</h1>
        {description && <p className="type-lead text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  );
}
