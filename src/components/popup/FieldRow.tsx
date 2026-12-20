import { useId, type ReactNode } from 'react';

import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/** The website's select without its frame: the row says enough, and its arrow ends where the switch does. */
export const ROW_TRIGGER =
  '-mr-2 w-auto max-w-full min-w-0 border-transparent hover:bg-muted *:data-[slot=select-value]:flex-initial dark:bg-transparent dark:hover:bg-muted';

/** A name, and what is chosen for it at the end of the row. */
export function FieldRow({
  label,
  note,
  children,
}: {
  label: string;
  /** Something about the choice that needs a look. */
  note?: string;
  children: (labelling: { 'aria-labelledby': string; 'aria-describedby'?: string }) => ReactNode;
}) {
  const id = useId();

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-4">
        <span id={id} className="shrink-0 text-sm font-medium">
          {label}
        </span>
        {children({ 'aria-labelledby': id, 'aria-describedby': note && `${id}-note` })}
      </div>
      {note && (
        <p id={`${id}-note`} className="pb-1 text-right type-caption text-attention" data-testid="popup-field-note">
          {note}
        </p>
      )}
    </div>
  );
}

/** A field with one choice out of a few. */
export function ChoiceField<Id extends string>({
  label,
  value,
  options,
  onChange,
  testId,
  optionTestId,
}: {
  label: string;
  value: Id;
  options: readonly { id: Id; label: string }[];
  onChange: (id: Id) => void;
  testId: string;
  /** Each option's test id is this with its own id behind it. */
  optionTestId: string;
}) {
  return (
    <FieldRow label={label}>
      {(labelling) => (
        <Select value={value} onValueChange={(next) => next && onChange(next)}>
          <SelectTrigger className={ROW_TRIGGER} data-testid={testId} {...labelling}>
            <SelectValue>{(chosen: Id) => options.find(({ id }) => id === chosen)?.label}</SelectValue>
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="end">
            <SelectGroup>
              {options.map(({ id, label: name }) => (
                <SelectItem key={id} value={id} data-testid={`${optionTestId}-${id}`}>
                  {name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
    </FieldRow>
  );
}
