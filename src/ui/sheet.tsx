import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { IconButton } from './controls.tsx';

/**
 * A panel that slides up from the bottom. Render it only while it is open.
 * Uses the browser's <dialog>, which handles focus, Escape and the Android back gesture.
 */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = before;
      dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // The backdrop belongs to the dialog itself
        if (e.target === e.currentTarget && e.clientY < e.currentTarget.getBoundingClientRect().top) onClose();
      }}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 tabIndex={-1} autoFocus className="display pt-1.5 text-2xl outline-none">{title}</h2>
        <IconButton label="Cerrar" className="-mr-1 bg-muted" onClick={onClose}><X size={20} /></IconButton>
      </div>
      {children}
    </dialog>
  );
}

/** One row in a sheet that works as a menu. */
export function MenuItem({ icon, children, danger, ...rest }: {
  icon: ReactNode; children: ReactNode; danger?: boolean; onClick: () => void; disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={`flex min-h-13 w-full items-center gap-3.5 text-left text-lg font-medium disabled:opacity-40 ${danger ? 'text-danger' : ''}`}
      {...rest}
    >
      {icon}{children}
    </button>
  );
}
