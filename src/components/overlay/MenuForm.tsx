import type { ReactNode } from 'react';

import { CloseButton } from './CloseButton';
import { ErrorNote } from './ErrorNote';

interface MenuFormProps {
  title: string;
  description: string;
  error?: string | null;
  /** The buttons, from left to right: the way back to the result, then the main one. */
  buttons: ReactNode;
  onSubmit: () => void;
  /** Closes the whole menu. */
  onClose: () => void;
  children?: ReactNode;
}

/** The frame of the menu's forms, built like the website's dialogs. */
export function MenuForm({ title, description, error, buttons, onSubmit, onClose, children }: MenuFormProps) {
  return (
    <form
      className="flex flex-col gap-4 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="flex items-start gap-2">
        <div className="flex flex-1 flex-col gap-1.5">
          <h2 className="type-subheading font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <CloseButton onClick={onClose} className="-mt-1.5 -mr-1.5" />
      </div>
      {children}
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="flex justify-end gap-2">{buttons}</div>
    </form>
  );
}
