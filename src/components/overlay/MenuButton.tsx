import type { ComponentProps } from 'react';
import { clsx } from 'cn/lite';
import { Loader2Icon } from 'lucide-react';

import { buttonVariants } from '@/components/ui/variants';

interface MenuButtonProps extends ComponentProps<'button'> {
  variant?: 'default' | 'outline';
  /** Spins and can't be pressed, while what it started is on its way. */
  busy?: boolean;
}

/** The website's button without Base UI, which would double the script that loads on every website. */
export function MenuButton({ variant = 'default', busy = false, disabled, className, children, ...props }: MenuButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={clsx(buttonVariants({ variant }), 'cursor-pointer', className)}
      {...props}
    >
      {busy && <Loader2Icon aria-hidden="true" className="animate-spin" />}
      {children}
    </button>
  );
}
