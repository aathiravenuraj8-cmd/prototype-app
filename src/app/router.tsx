import { createBrowserRouter, Link, useRouteError } from 'react-router-dom';
import { ErrorState } from '../components/ui/States';

const page = (loader: () => Promise<{ default: React.ComponentType }>) => async () => ({
  Component: (await loader()).default,
});

function RouteError() {
  const err = useRouteError() as Error | undefined;
  return (
    <div className="p-4">
      <ErrorState message={err?.message} onRetry={() => window.location.reload()} />
    </div>
  );
}

function NotFound() {
  return (
    <div className="grid h-full place-items-center p-6 text-center">
      <div>
        <p className="font-display text-5xl font-bold neon-danger">404</p>
        <p className="mt-2 text-muted">This page slipped through the shield.</p>
        <Link to="/" className="mt-4 inline-block text-brand underline">
          Back to FinShield
        </Link>
      </div>
    </div>
  );
}

export const router = createBrowserRouter(
  [
    { path: '/', lazy: page(() => import('../features/landing/LandingPage')), errorElement: <RouteError /> },
    {
      path: '/app',
      lazy: page(() => import('./AppLayout')),
      errorElement: <RouteError />,
      children: [
        { index: true, lazy: page(() => import('../features/home/HomePage')), errorElement: <RouteError /> },
        { path: 'pay', lazy: page(() => import('../features/pay/PayPage')), errorElement: <RouteError /> },
        { path: 'scan', lazy: page(() => import('../features/qr/QrScanPage')), errorElement: <RouteError /> },
        {
          path: 'scanner',
          lazy: page(() => import('../features/scanner/ScannerPage')),
          errorElement: <RouteError />,
        },
        {
          path: 'history',
          lazy: page(() => import('../features/history/HistoryPage')),
          errorElement: <RouteError />,
        },
        {
          path: 'security',
          lazy: page(() => import('../features/security/SecurityPage')),
          errorElement: <RouteError />,
        },
        {
          path: 'controls',
          lazy: page(() => import('../features/controls/ControlsPage')),
          errorElement: <RouteError />,
        },
        {
          path: 'guardian',
          lazy: page(() => import('../features/guardian/GuardianSettingsPage')),
          errorElement: <RouteError />,
        },
        {
          path: 'loan',
          lazy: page(() => import('../features/loan/LoanCheckerPage')),
          errorElement: <RouteError />,
        },
        { path: 'quiz', lazy: page(() => import('../features/quiz/QuizPage')), errorElement: <RouteError /> },
        {
          path: 'report',
          lazy: page(() => import('../features/report/ReportPage')),
          errorElement: <RouteError />,
        },
      ],
    },
    {
      path: '/guardian',
      lazy: page(() => import('../features/guardian/GuardianViewPage')),
      errorElement: <RouteError />,
    },
    {
      path: '/analyst',
      lazy: page(() => import('../features/analyst/AnalystPage')),
      errorElement: <RouteError />,
    },
    { path: '*', element: <NotFound /> },
  ],
  {
    future: {
      v7_relativeSplatPath: true,
      v7_fetcherPersist: true,
      v7_normalizeFormMethod: true,
      v7_partialHydration: true,
      v7_skipActionErrorRevalidation: true,
    },
  },
);
