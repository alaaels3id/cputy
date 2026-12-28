import React, { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Button, Dialog, RadioOptions } from '../ui';
import { formatBytes } from '../utils/formatters';
import type { CleanMode } from './CleanScreen';

export interface CleanRequest {
  paths: string[];
  size: number;
  /** Replaces "Clean 4.8 GB?". */
  title?: string;
  description?: string;
  /** Set when the user already chose how to remove the items; otherwise the dialog asks. */
  mode?: CleanMode;
}

interface CleanDialogProps {
  request: CleanRequest;
  onConfirm: (mode: CleanMode) => void;
  onClose: () => void;
}

/** Asks before cleaning. Mount it for one request, so each one starts with the Trash selected. */
export const CleanDialog: React.FC<CleanDialogProps> = ({ request, onConfirm, onClose }) => {
  const { text: { cleaning: text } } = useLanguage();
  const [chosen, setChosen] = useState<CleanMode>('trash');
  const mode = request.mode ?? chosen;
  // Isolated, so Arabic text around the size never reorders it.
  const size = `\u2066${formatBytes(request.size)}\u2069`;
  const modes = [
    { value: 'trash', label: text.toTrash, hint: text.trashHint },
    { value: 'permanent', label: text.permanently, hint: text.permanentHint },
  ] as const;

  return (
    <Dialog
      open
      onClose={onClose}
      title={request.title ?? (request.mode === 'permanent' ? text.confirmPermanentTitle(size) : text.confirmTitle(size))}
      actions={
        <>
          <Button size="lg" onClick={() => onConfirm(mode)}>{mode === 'permanent' ? text.permanently : text.toTrash}</Button>
          <Button size="lg" variant="secondary" onClick={onClose}>{text.cancel}</Button>
        </>
      }
    >
      {request.description && <p className="text-[15px] text-ui-muted">{request.description}</p>}
      {request.mode ? (
        <p className="text-[15px]">{request.mode === 'permanent' ? text.permanentHint : text.trashHint}</p>
      ) : (
        <RadioOptions label={text.howToRemove} options={modes} value={chosen} onChange={setChosen} />
      )}
    </Dialog>
  );
};
