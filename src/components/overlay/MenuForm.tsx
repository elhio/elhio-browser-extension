import { useRef, type ReactNode } from 'react';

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
  // Sending and sharing happen only on the user's own click or Enter. A website's `requestSubmit()`
  // fires a trusted submit event too, so the click on the submit button is what tells them apart.
  const userSubmitted = useRef(false);

  return (
    <form
      className="flex flex-col gap-4 p-4"
      onClickCapture={(event) => {
        if ((event.target as Element).closest('button[type="submit"]')) {
          userSubmitted.current = event.nativeEvent.isTrusted;
        }
      }}
      onSubmit={(event) => {
        event.preventDefault();
        const trusted = userSubmitted.current;
        userSubmitted.current = false;
        if (trusted) onSubmit();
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
