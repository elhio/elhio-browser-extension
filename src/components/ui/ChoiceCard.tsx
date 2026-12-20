import type { ReactNode } from "react"
import { cn } from "cn"

/**
 * One choice of the setup: its control with a title and a line about it, all of it clickable. The
 * control says by itself whether it is chosen, and the card's border follows.
 *
 * @property control - A Checkbox, RadioGroupItem or Switch
 * @property reason - Why it can't be chosen, in place of the description
 */
export function ChoiceCard({
  title,
  description,
  reason,
  control,
}: {
  title: string
  description?: string
  reason?: string
  control: ReactNode
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-3.5 rounded-lg border p-3.5 transition-colors hover:bg-muted/50 has-data-checked:border-primary",
        "has-data-disabled:cursor-not-allowed has-data-disabled:hover:bg-transparent",
      )}
    >
      {control}
      <span className="flex min-w-0 flex-col">
        <span className={cn("type-body font-medium", reason && "opacity-60")}>{title}</span>
        {(reason ?? description) && (
          <span className="type-caption text-muted-foreground">{reason ?? description}</span>
        )}
      </span>
    </label>
  )
}
