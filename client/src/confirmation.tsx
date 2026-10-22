import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
type Confirmation = {
  title: string;
  message: string;
  confirmLabel: string;
  detail?: string;
  danger?: boolean;
};
export function useConfirmation() {
  const [request, setRequest] = useState<Confirmation | null>(null);
  const resolveRef = useRef<((accepted: boolean) => void) | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const id = useId();
  const finish = useCallback((accepted: boolean) => {
    const resolve = resolveRef.current;
    if (!resolve) return;
    resolveRef.current = null;
    dialogRef.current?.close?.();
    setRequest(null);
    resolve(accepted);
  }, []);
  useEffect(
    () => () => {
      resolveRef.current?.(false);
      resolveRef.current = null;
    },
    [],
  );
  useEffect(() => {
    if (!request) return;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      if (dialog.showModal) dialog.showModal();
      else dialog.setAttribute('open', '');
      dialog.querySelector<HTMLButtonElement>('.secondary')?.focus();
    }
  }, [request]);
  const confirm = useCallback((options: Confirmation): Promise<boolean> => {
    if (resolveRef.current) return Promise.resolve(false);
    return new Promise((resolve) => {
      resolveRef.current = resolve;
      setRequest(options);
    });
  }, []);
  const confirmationDialog = request
    ? createPortal(
        <dialog
          ref={dialogRef}
          className="confirmation-modal"
          aria-labelledby={`${id}-title`}
          aria-describedby={`${id}-message`}
          onCancel={(event) => {
            event.preventDefault();
            finish(false);
          }}
          onClose={() => finish(false)}
        >
          <button
            type="button"
            className="confirmation-close"
            aria-label="Close confirmation"
            onClick={() => finish(false)}
          >
            ×
          </button>
          <p className="confirmation-kicker">Please confirm</p>
          <h2 id={`${id}-title`}>{request.title}</h2>
          <p id={`${id}-message`} className="confirmation-message">
            {request.message}
          </p>
          {request.detail && <p className="confirmation-detail">{request.detail}</p>}
          <div className="confirmation-actions">
            <button type="button" className="secondary" autoFocus onClick={() => finish(false)}>
              Cancel
            </button>
            <button
              type="button"
              className={request.danger ? 'danger' : 'confirmation-primary'}
              onClick={() => finish(true)}
            >
              {request.confirmLabel}
            </button>
          </div>
        </dialog>,
        document.body,
      )
    : null;
  return { confirm, confirmationDialog };
}
