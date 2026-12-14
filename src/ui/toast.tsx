import { useEffect } from 'react';
import { create } from 'zustand';

type Toast = { key: number; text: string; action?: { label: string; run: () => void } };

const useToast = create<{ toast: Toast | null }>(() => ({ toast: null }));

export const toast = (text: string, action?: Toast['action']) =>
  useToast.setState({ toast: { key: Date.now(), text, action } });

/** For errors nobody else handles: shows the reason. */
export const toastError = (error: unknown) => toast(error instanceof Error ? error.message : 'Algo salió mal. Inténtalo de nuevo.');

export function Toaster() {
  const current = useToast((s) => s.toast);
  const close = () => useToast.setState({ toast: null });

  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(close, current.action ? 6000 : 4000);
    return () => clearTimeout(timer);
  }, [current]);

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-[30rem] px-5">
      {current && (
        <div key={current.key} className="toast-in on-hero pointer-events-auto flex min-h-13 items-center justify-between gap-4 rounded-md border border-hero-track bg-hero py-1 pr-2 pl-5 text-on-hero">
          <span className="py-2.5">{current.text}</span>
          {current.action && (
            <button
              type="button" className="min-h-11 shrink-0 px-3 font-bold text-primary"
              onClick={() => { current.action!.run(); close(); }}
            >
              {current.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
