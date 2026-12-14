import { AnimatePresence, m } from 'framer-motion';
import { useEffect, useRef, type ReactNode } from 'react';
import { FramePortal } from '../layout/FramePortal';

interface Props {
  open: boolean;
  onClose?: () => void;
  labelledBy: string;
  children: ReactNode;
  dismissable?: boolean;
}

/**
 * Bottom-sheet dialog that lives inside the phone frame. It traps focus,
 * closes on Escape (when dismissable) and gives focus back on close.
 */
export function Modal({ open, onClose, labelledBy, children, dismissable = true }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const restore = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    restore.current = document.activeElement as HTMLElement | null;
    const id = requestAnimationFrame(() => {
      const first = panel.current?.querySelector<HTMLElement>(
        '[data-autofocus], button:not([disabled]), input, textarea, [href]',
      );
      first?.focus();
    });
    return () => {
      cancelAnimationFrame(id);
      restore.current?.focus?.();
    };
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && dismissable) {
      e.stopPropagation();
      onClose?.();
    }
    if (e.key !== 'Tab' || !panel.current) return;
    const items = Array.from(
      panel.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input, textarea, [href], [tabindex="0"]',
      ),
    );
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <FramePortal>
      <AnimatePresence>
        {open && (
          <m.div
            className="absolute inset-0 z-40 flex items-end justify-center bg-bg/75 sm:items-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && dismissable) onClose?.();
            }}
          >
            <m.div
              ref={panel}
              role="dialog"
              aria-modal="true"
              aria-labelledby={labelledBy}
              onKeyDown={onKeyDown}
              className="surface thin-scroll m-3 max-h-[92%] w-full max-w-[400px] overflow-y-auto p-5 shadow-[0_0_40px_rgb(0_0_0/0.6)]"
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            >
              {children}
            </m.div>
          </m.div>
        )}
      </AnimatePresence>
    </FramePortal>
  );
}
