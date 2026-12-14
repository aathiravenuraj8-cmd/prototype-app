import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Renders overlays into the phone frame (not the scroll area), so they always cover the whole screen. */
export function FramePortal({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useEffect(() => setTarget(document.getElementById('frame-overlay') ?? document.body), []);
  return target ? createPortal(children, target) : null;
}
