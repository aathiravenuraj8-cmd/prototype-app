import clsx from 'clsx';
import { AnimatePresence, m } from 'framer-motion';
import { History, Home, IndianRupee, MessageSquareWarning, QrCode, Shield, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation, useNavigation, useOutlet } from 'react-router-dom';
import { LanguageSwitcher } from '../components/layout/LanguageSwitcher';
import { Logo } from '../components/layout/Logo';
import { PhoneFrame } from '../components/layout/PhoneFrame';
import { Chip } from '../components/ui/Chip';
import { OfflineBanner } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { pingEngine, useEngineStatus } from '../lib/api';
import { useStore } from '../lib/store';
import { DemoConsole } from './DemoConsole';
import LoginScreen from '../features/auth/LoginScreen';

const NAV = [
  { to: '/app', end: true, key: 'home', Icon: Home },
  { to: '/app/pay', key: 'pay', Icon: IndianRupee },
  { to: '/app/scan', key: 'scan', Icon: QrCode },
  { to: '/app/history', key: 'history', Icon: History },
  { to: '/app/security', key: 'security', Icon: Shield },
] as const;

// The floating Scam Scan button only appears where it cannot cover a primary action.
const FAB_ROUTES = new Set(['/app', '/app/history', '/app/security']);

function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

export default function AppLayout() {
  const { t } = useTranslation();
  const { state, refreshToken } = useStore();
  const outlet = useOutlet();
  const location = useLocation();
  const navigation = useNavigation();
  const engine = useEngineStatus();
  const online = useOnline();
  const { toast } = useToast();
  const scroller = useRef<HTMLElement>(null);
  const warned = useRef(false);

  // Probe the engine once, then get a token if we are logged in without one.
  useEffect(() => {
    void pingEngine().then((ok) => {
      if (ok && state.user && !state.token) void refreshToken();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.user?.name]);

  useEffect(() => {
    if (engine === 'offline' && !warned.current) {
      warned.current = true;
      toast({ tone: 'caution', title: t('state.onDevice'), description: t('state.onDeviceBody') });
    }
    if (engine === 'online') warned.current = false;
  }, [engine, t, toast]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [location.pathname]);

  const loading = navigation.state === 'loading';
  const showFab = FAB_ROUTES.has(location.pathname.replace(/\/$/, '') || '/app');

  return (
    <PhoneFrame aside={<DemoConsole />}>
      {!state.user ? (
        <LoginScreen />
      ) : (
        <>
          <header className="relative z-20 flex items-center justify-between gap-2 px-4 pb-2 pt-[max(14px,env(safe-area-inset-top))] md:pt-8">
            <NavLink to="/app" aria-label="FinShield home" className="rounded-lg">
              <Logo />
            </NavLink>
            <div className="flex items-center gap-1.5">
              <Chip
                tone={engine === 'offline' ? 'caution' : 'brand'}
                icon={<Zap className="h-3 w-3" aria-hidden />}
                className="hidden max-w-[130px] overflow-hidden whitespace-nowrap min-[380px]:inline-flex"
              >
                {engine === 'offline' ? t('app.guardLocal') : t('app.guardOn')}
              </Chip>
              <LanguageSwitcher />
            </div>
            {loading && (
              <div className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden" aria-hidden>
                <div className="h-full w-1/3 animate-[shimmer_0.9s_linear_infinite] bg-gradient-to-r from-transparent via-brand to-transparent" />
              </div>
            )}
          </header>
          {!online && <OfflineBanner />}
          <main
            ref={scroller}
            id="main"
            className={clsx(
              'thin-scroll relative flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pt-2',
              showFab ? 'pb-44' : 'pb-24',
            )}
          >
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={location.pathname}
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                {outlet}
              </m.div>
            </AnimatePresence>
          </main>

          {showFab && (
            <NavLink
              to="/app/scanner"
              aria-label={t('nav.scamScan')}
              className="absolute bottom-[86px] right-4 z-30 flex h-14 items-center gap-2 rounded-full border border-danger/60 bg-panel/95 pl-4 pr-5 text-sm font-semibold text-fg shadow-[0_0_24px_rgb(255_46_136/0.45)] transition-transform active:scale-95"
            >
              <MessageSquareWarning className="h-5 w-5 text-danger" aria-hidden />
              {t('nav.scamScan')}
            </NavLink>
          )}

          <nav
            aria-label={t('nav.main')}
            className="absolute inset-x-0 bottom-0 z-20 border-t border-line bg-panel/95 pb-[env(safe-area-inset-bottom)] md:rounded-b-[42px] md:pb-3"
          >
            <ul className="grid grid-cols-5">
              {NAV.map(({ to, key, Icon, ...rest }) => (
                <li key={key}>
                  <NavLink
                    to={to}
                    end={'end' in rest}
                    className={({ isActive }) =>
                      clsx(
                        'flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                        isActive
                          ? 'text-brand [text-shadow:0_0_10px_rgb(0_229_255/0.6)]'
                          : 'text-muted hover:text-fg',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={clsx(
                            'h-[22px] w-[22px]',
                            isActive && 'drop-shadow-[0_0_6px_rgb(0_229_255/0.8)]',
                          )}
                          aria-hidden
                        />
                        {t(`nav.${key}`)}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </>
      )}
    </PhoneFrame>
  );
}
