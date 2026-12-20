import { cn } from 'cn';
import { XIcon } from 'lucide-react';

import { buttonVariants } from '@/components/ui/variants';
import { t } from '@/lib/i18n';

export function CloseButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-label={t('menu_close')}
      onClick={onClick}
      className={cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), 'text-muted-foreground', className)}
    >
      <XIcon aria-hidden="true" />
    </button>
  );
}
