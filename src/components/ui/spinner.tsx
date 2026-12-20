import { cn } from "cn"
import { Loader2Icon } from "lucide-react"

/** Decorative: what is going on is said by the text or the control beside it. */
export function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <Loader2Icon
      data-slot="spinner"
      aria-hidden="true"
      className={cn("size-4 animate-spin", className)}
      {...props}
    />
  )
}
