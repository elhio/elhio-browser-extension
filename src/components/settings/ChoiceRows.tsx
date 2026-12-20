import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { SettingsRow } from './SettingsSection';

/** One of the choices, with what it does. */
export interface Choice<Id extends string> {
  id: Id;
  title: string;
  description: string;
  /** Why it can't be chosen, in place of the description. One that is chosen already stays chosen. */
  problem?: string;
}

/** One choice out of a few, each with its explanation. */
export function ChoiceRows<Id extends string>({
  label,
  value,
  choices,
  onChange,
  testId,
}: {
  label: string;
  value: Id;
  choices: readonly Choice<Id>[];
  onChange: (id: Id) => void;
  /** Each choice's test id is this with its own id behind it. */
  testId: string;
}) {
  return (
    <RadioGroup aria-label={label} value={value} onValueChange={(next) => onChange(next as Id)} className="gap-0">
      {choices.map(({ id, title, description, problem }) => {
        const isChosen = id === value;

        return (
          <SettingsRow
            key={id}
            label={title}
            description={problem && isChosen ? <span className="text-attention">{problem}</span> : (problem ?? description)}
            muted={!!problem && !isChosen}
            control={(labelling) => (
              <RadioGroupItem
                {...labelling}
                value={id}
                disabled={!!problem && !isChosen}
                data-testid={`${testId}-${id}`}
              />
            )}
          />
        );
      })}
    </RadioGroup>
  );
}
