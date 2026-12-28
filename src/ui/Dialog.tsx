import React, { useEffect, useId, useRef } from 'react';
import { HEADING_COLOR } from './styles';

interface DialogProps {
  open: boolean;
  title: React.ReactNode;
  /** Called for Escape and for a click outside; the owner then sets `open` to false. */
  onClose: () => void;
  children: React.ReactNode;
  /** The buttons, main action first. */
  actions: React.ReactNode;
}

/** A question to answer before going on. The native element keeps keyboard focus inside it. */
export const Dialog: React.FC<DialogProps> = ({ open, title, onClose, children, actions }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // Start on the title, so pressing Enter right away cannot confirm a deletion.
      titleRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // The content fills the dialog, so only a click on the backdrop hits the element itself.
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto w-full max-w-115 p-0 rounded-[10px] border border-ui-line bg-ui-panel text-ui-ink font-ui-regular backdrop:bg-ui-backdrop"
    >
      <div className="flex flex-col gap-4 p-7">
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className={`outline-none text-[22px] leading-snug font-ui-bold ${HEADING_COLOR}`}>
          {title}
        </h2>
        {children}
        <div className="flex flex-wrap gap-3">{actions}</div>
      </div>
    </dialog>
  );
};
