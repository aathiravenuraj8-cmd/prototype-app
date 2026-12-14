import type { ReactNode } from 'react';

/**
 * Mobile: the app fills the screen. Desktop (≥768px): it sits inside a neon
 * phone frame, and anything passed as `aside` is shown next to it.
 */
export function PhoneFrame({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex h-full w-full items-center justify-center gap-10 md:p-6">
      {aside && <div className="hidden w-[300px] shrink-0 lg:block">{aside}</div>}
      <div
        className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-bg md:h-[min(880px,calc(100dvh-48px))] md:w-[400px] md:rounded-[44px] md:border-2 md:border-[#232a5c] md:shadow-[0_0_0_7px_#0a0d20,0_0_50px_rgb(0_229_255/0.22)]"
        style={{ background: 'radial-gradient(120% 55% at 50% 0%, #141a45 0%, rgb(5 6 15) 60%)' }}
      >
        <div
          className="pointer-events-none absolute left-1/2 top-0 z-30 hidden h-[24px] w-[118px] -translate-x-1/2 rounded-b-2xl bg-black md:block"
          aria-hidden
        />
        {children}
        <div
          id="frame-overlay"
          className="pointer-events-none absolute inset-0 z-40 [&>*]:pointer-events-auto"
        />
      </div>
    </div>
  );
}
