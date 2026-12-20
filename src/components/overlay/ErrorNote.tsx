import type { ReactNode } from 'react';
import { CircleAlertIcon } from 'lucide-react';

/** What went wrong, announced at once. */
export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex min-w-0 flex-1 gap-1.5 type-caption text-destructive">
      <CircleAlertIcon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
