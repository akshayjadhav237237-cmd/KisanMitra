import type * as React from 'react';
import { lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AppProvider, useApp } from './context/AppContext';

const About = lazy(() => import('./pages/About'));
const Advisory = lazy(() => import('./pages/Advisory'));
const Calendar = lazy(() => import('./pages/Calendar'));
const Home = lazy(() => import('./pages/Home'));
const Impact = lazy(() => import('./pages/Impact'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const Photo = lazy(() => import('./pages/Photo'));
const Saved = lazy(() => import('./pages/Saved'));

function PageLoader(): React.JSX.Element {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-[45vh] items-center justify-center">
      <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-white px-5 py-3 text-sm font-bold text-emerald-950 shadow-xs">
        <Loader2 className="h-5 w-5 animate-spin text-emerald-700" aria-hidden={true} />
        <span>{t('common.loading')}</span>
      </div>
    </div>
  );
}

function ConsentGuard({ children }: { children: React.ReactElement }): React.JSX.Element {
  const { t } = useTranslation();
  const { ready, profile, demoMode } = useApp();

  if (!ready) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center">
        <div className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-white px-5 py-3 text-sm font-bold text-emerald-950 shadow-xs">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-700" aria-hidden={true} />
          <span>{t('common.loading')}</span>
        </div>
      </div>
    );
  }

  if (!profile?.consentAccepted && !demoMode) {
    return <Navigate to="/onboarding" replace />;
  }

  return children;
}

export function App(): React.JSX.Element {
  return (
    <AppProvider>
      <BrowserRouter>
        <Layout>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/onboarding" element={<Onboarding />} />
              <Route path="/" element={<ConsentGuard><Home /></ConsentGuard>} />
              <Route path="/advisory" element={<ConsentGuard><Advisory /></ConsentGuard>} />
              <Route path="/photo" element={<ConsentGuard><Photo /></ConsentGuard>} />
              <Route path="/calendar" element={<ConsentGuard><Calendar /></ConsentGuard>} />
              <Route path="/saved" element={<ConsentGuard><Saved /></ConsentGuard>} />
              <Route path="/impact" element={<ConsentGuard><Impact /></ConsentGuard>} />
              <Route path="/about" element={<About />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </Layout>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
