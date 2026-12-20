import { clsx } from 'cn/lite';
import { XIcon } from 'lucide-react';

import { buttonVariants } from '@/components/ui/variants';
import { t } from '@/lib/i18n';

/** The menu's close button, as in the website's dialogs. */
export function CloseButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-label={t('menu_close')}
      onClick={onClick}
      className={clsx(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), 'text-muted-foreground', className)}
    >
      <XIcon aria-hidden="true" />
    </button>
  );
}
