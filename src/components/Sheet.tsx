import { useEffect, useRef, type ReactNode } from 'react';
import { CloseIcon } from './icons';
import styles from './Sheet.module.css';

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Hide the × button (e.g. for a first-run prompt that needs an explicit choice). */
  hideClose?: boolean;
}

/**
 * Modal built on <dialog>: native focus trapping, Esc to close, top-layer rendering.
 * Shows as a bottom sheet on phones and a centered card on wider screens.
 */
export function Sheet({ open, title, onClose, children, hideClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // Esc fires 'cancel'; keep React state as the source of truth.
    const onCancel = (e: Event) => {
      e.preventDefault();
      onCloseRef.current();
    };
    dialog.addEventListener('cancel', onCancel);
    return () => dialog.removeEventListener('cancel', onCancel);
  }, []);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={open ? 'sheet-title' : undefined}
      onClick={(e) => {
        // A click whose target is the <dialog> itself landed on the backdrop.
        if (e.target === e.currentTarget && !hideClose) onClose();
      }}
    >
      {open && (
        <div className={styles.inner}>
          <header className={styles.header}>
            <h2 id="sheet-title" className={styles.title}>
              {title}
            </h2>
            {!hideClose && (
              <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
                <CloseIcon size={22} />
              </button>
            )}
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}
