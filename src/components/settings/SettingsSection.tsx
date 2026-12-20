import { useId, type ReactNode } from 'react';
import { cn } from 'cn';

/**
 * One section of the settings page, as on the website: its heading with a sentence about it, and its rows
 * on plain ground.
 *
 * @property id - Lets a link open the settings at this section (see `useScrollToSection`)
 */
export function SettingsSection({
  id,
  title,
  description,
  children,
}: {
  id?: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  const headingId = useId();

  return (
    <section id={id} aria-labelledby={headingId} className="flex scroll-mt-6 flex-col gap-2.5">
      <div className="flex flex-col gap-0.5">
        <h2 id={headingId} className="type-subheading">
          {title}
        </h2>
        <p className="max-w-[60ch] type-body text-muted-foreground">{description}</p>
      </div>
      <div className="flex flex-col">{children}</div>
    </section>
  );
}

/** The ids that name and describe a row's control, for it to spread. */
export interface RowLabelling {
  'aria-labelledby': string;
  'aria-describedby'?: string;
}

/**
 * A label with a line about it, and its control at the end. A click anywhere in the row reaches the
 * control, which can be far from its text in a wide window.
 *
 * @property control - Draws the switch or radio button, named by the row's own text
 */
export function SettingsRow({
  label,
  description,
  control,
  muted = false,
}: {
  label: ReactNode;
  description: ReactNode;
  control: (labelling: RowLabelling) => ReactNode;
  /** Steps back, as its control is disabled. */
  muted?: boolean;
}) {
  const id = useId();

  return (
    <label className="flex min-h-13 cursor-pointer items-center justify-between gap-4 py-2 has-data-disabled:cursor-default">
      <span className={cn('flex min-w-0 flex-col', muted && 'opacity-60')}>
        <span id={`${id}-label`} className="type-body">
          {label}
        </span>
        <span id={`${id}-description`} className="type-caption text-muted-foreground">
          {description}
        </span>
      </span>
      {control({ 'aria-labelledby': `${id}-label`, 'aria-describedby': `${id}-description` })}
    </label>
  );
}

/** A line of text and what can be done about it. */
export function ActionRow({ children, action }: { children: ReactNode; action: ReactNode }) {
  return (
    <div className="flex min-h-13 items-center justify-between gap-4 py-2">
      <span className="min-w-0 type-body wrap-anywhere">{children}</span>
      {action}
    </div>
  );
}
