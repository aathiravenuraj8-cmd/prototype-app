import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion';
import { RouterProvider } from 'react-router-dom';
import { ToastProvider } from '../components/ui/Toast';
import { StoreProvider } from '../lib/store';
import { router } from './router';

function BootSplash() {
  return (
    <div className="grid h-full place-items-center" role="status" aria-label="Loading FinShield">
      <p className="font-display text-2xl font-bold">
        Fin<span className="neon-brand">Shield</span>
      </p>
    </div>
  );
}

export function Root() {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <StoreProvider>
          <ToastProvider>
            <div className="space-bg" aria-hidden />
            <div className="relative z-10 h-full">
              <RouterProvider
                router={router}
                fallbackElement={<BootSplash />}
                future={{ v7_startTransition: true }}
              />
            </div>
          </ToastProvider>
        </StoreProvider>
      </MotionConfig>
    </LazyMotion>
  );
}
