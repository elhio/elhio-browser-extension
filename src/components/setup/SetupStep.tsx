import type { ReactNode } from 'react';

/** The frame every step of the setup shares: a title, what it is about, and its choices. */
export function SetupStep({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="flex animate-in flex-col gap-6 duration-300 fade-in slide-in-from-right-2">
      <div className="flex flex-col gap-2">
        <h1 className="type-title">{title}</h1>
        <p className="type-body text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}
