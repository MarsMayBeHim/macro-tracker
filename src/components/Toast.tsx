import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import styles from './Toast.module.css';

export interface ToastOptions {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** ms, default 5000; 0 keeps it open until replaced or acted on */
  duration?: number;
}

interface ToastState extends ToastOptions {
  key: number;
}

const ToastContext = createContext<(opts: ToastOptions) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

/** One toast at a time; a new toast replaces the current one. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const counter = useRef(0);

  const dismiss = useCallback(() => {
    window.clearTimeout(timer.current);
    setToast(null);
  }, []);

  const show = useCallback((opts: ToastOptions) => {
    window.clearTimeout(timer.current);
    counter.current += 1;
    setToast({ ...opts, key: counter.current });
    const duration = opts.duration ?? 5000;
    // duration 0 = stays until acted on or replaced.
    if (duration > 0) timer.current = window.setTimeout(() => setToast(null), duration);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={styles.region} role="status" aria-live="polite">
        {toast && (
          <div key={toast.key} className={styles.toast}>
            <span className={styles.message}>{toast.message}</span>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                className={styles.action}
                onClick={() => {
                  toast.onAction?.();
                  dismiss();
                }}
              >
                {toast.actionLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
