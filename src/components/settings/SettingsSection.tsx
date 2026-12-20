import { useId, type ReactNode } from 'react';
import { cn } from 'cn';

/**
 * One section of the settings page, as on the website: its heading, and its rows on plain ground.
 *
 * @property id - Lets a link open the settings at this section (see `useScrollToCard`)
 */
export function SettingsSection({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  const headingId = useId();

  return (
    <section id={id} aria-labelledby={headingId} className="flex scroll-mt-6 flex-col gap-1">
      <h2 id={headingId} className="type-subheading">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The ids that name and describe a row's control, for it to spread. */
export interface RowLabelling {
  'aria-labelledby': string;
  'aria-describedby'?: string;
}

/**
 * A label with a line about it, and what can be set at its end.
 *
 * @property control - Draws the control, named by the row's own text
 */
export function SettingsRow({
  label,
  description,
  control,
  muted = false,
}: {
  label: ReactNode;
  description?: ReactNode;
  control: (labelling: RowLabelling) => ReactNode;
  /** Steps back, as its control is disabled. */
  muted?: boolean;
}) {
  const id = useId();

  return (
    <div className="flex min-h-13 items-center justify-between gap-4 py-2">
      <div className={cn('flex min-w-0 flex-col', muted && 'opacity-60')}>
        <span id={`${id}-label`} className="type-body">
          {label}
        </span>
        {description && (
          <span id={`${id}-description`} className="type-caption text-muted-foreground">
            {description}
          </span>
        )}
      </div>
      {control({
        'aria-labelledby': `${id}-label`,
        ...(description ? { 'aria-describedby': `${id}-description` } : {}),
      })}
    </div>
  );
}
