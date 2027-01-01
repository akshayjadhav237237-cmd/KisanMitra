import type * as React from 'react';
import {
  BarChart3,
  BookmarkCheck,
  CalendarDays,
  Camera,
  Contrast,
  FileCheck2,
  FlaskConical,
  Home as HomeIcon,
  Info,
  Sprout,
  Type,
  UserCog,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { DemoBanner } from './DemoBanner';
import { InstallPrompt } from './InstallPrompt';
import { LanguageSwitcher } from './LanguageSwitcher';
import { OfflineBanner } from './OfflineBanner';
import { VoqalizeVoiceButton } from './VoqalizeVoiceButton';

interface NavTabItem {
  to: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const BOTTOM_TABS: readonly NavTabItem[] = [
  { to: '/', labelKey: 'nav.home', icon: HomeIcon },
  { to: '/advisory', labelKey: 'nav.advisory', icon: FileCheck2 },
  { to: '/photo', labelKey: 'nav.photo', icon: Camera },
  { to: '/calendar', labelKey: 'nav.calendar', icon: CalendarDays },
  { to: '/saved', labelKey: 'nav.saved', icon: BookmarkCheck },
];

export function Layout({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    profile,
    a11y,
    setA11y,
    demoMode,
    enableDemoMode,
    disableDemoMode,
  } = useApp();

  const hc = a11y.highContrast;
  const hasAccess = Boolean(profile?.consentAccepted || demoMode);
  const hideBottomNav = !hasAccess;

  const handleToggleLargeText = () => {
    void setA11y({ ...a11y, largeText: !a11y.largeText });
  };

  const handleToggleContrast = () => {
    void setA11y({ ...a11y, highContrast: !a11y.highContrast });
  };

  const handleToggleDemo = () => {
    if (demoMode) {
      void disableDemoMode();
    } else {
      void enableDemoMode().then(() => {
        if (location.pathname === '/onboarding') {
          navigate('/');
        }
      });
    }
  };

  return (
    <div
      className={
        hc
          ? 'min-h-screen bg-white text-black'
          : 'min-h-screen bg-[#f4f7f2] text-slate-900'
      }
    >
      {/* Sticky Top Header */}
      <header
        className={
          hc
            ? 'km-header sticky top-0 z-40 border-b-4 border-yellow-400 bg-black text-white shadow-sm'
            : 'km-header sticky top-0 z-40 border-b border-emerald-900/20 bg-emerald-800 text-white shadow-sm'
        }
      >
        <div className="mx-auto max-w-3xl px-3 py-2.5 sm:px-4">
          {/* Top row: Brand + Language + Demo quick toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              to="/"
              className="touch-target inline-flex items-center gap-2 rounded-xl px-1.5 py-1 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300"
            >
              <span
                className={
                  hc
                    ? 'flex h-10 w-10 items-center justify-center rounded-xl border-2 border-yellow-300 bg-black text-yellow-300'
                    : 'flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-950/60 text-emerald-200 ring-1 ring-emerald-300/30'
                }
              >
                <Sprout className="h-6 w-6" aria-hidden={true} />
              </span>
              <span className="flex flex-col leading-tight">
                <span className="text-lg font-extrabold tracking-tight">
                  {t('common.app_name')}
                </span>
                <span className="hidden text-[11px] font-medium text-emerald-100 sm:block">
                  {t('common.tagline')}
                </span>
              </span>
            </Link>

            <div className="flex flex-wrap items-center gap-1.5">
              <LanguageSwitcher compact />
              <button
                type="button"
                onClick={handleToggleDemo}
                aria-pressed={demoMode}
                className={
                  demoMode
                    ? 'touch-target inline-flex items-center gap-1.5 rounded-xl border-2 border-yellow-300 bg-yellow-300 px-3 py-2 text-xs font-extrabold text-black shadow-xs cursor-pointer'
                    : 'touch-target inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-emerald-900/80 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-950 cursor-pointer'
                }
              >
                <FlaskConical className="h-4 w-4 shrink-0" aria-hidden={true} />
                <span>{t('demo.toggle_label')}</span>
              </button>
            </div>
          </div>

          {/* Second row: Accessibility toggles + Utility page links */}
          <nav
            aria-label="Accessibility and quick links"
            className="mt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-white/15 pt-2"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleLargeText}
                aria-pressed={a11y.largeText}
                className={
                  a11y.largeText
                    ? 'touch-target inline-flex items-center gap-1.5 rounded-lg border-2 border-yellow-300 bg-yellow-300 px-2.5 py-1.5 text-xs font-extrabold text-black cursor-pointer'
                    : 'touch-target inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer'
                }
              >
                <Type className="h-4 w-4 shrink-0" aria-hidden={true} />
                <span>A+ {t('common.large_text')}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleContrast}
                aria-pressed={a11y.highContrast}
                className={
                  a11y.highContrast
                    ? 'touch-target inline-flex items-center gap-1.5 rounded-lg border-2 border-yellow-300 bg-yellow-300 px-2.5 py-1.5 text-xs font-extrabold text-black cursor-pointer'
                    : 'touch-target inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer'
                }
              >
                <Contrast className="h-4 w-4 shrink-0" aria-hidden={true} />
                <span>{t('common.high_contrast')}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {hasAccess && (
                <NavLink
                  to="/impact"
                  className={({ isActive }) =>
                    `touch-target inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-white text-emerald-950 font-bold'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`
                  }
                >
                  <BarChart3 className="h-4 w-4 shrink-0" aria-hidden={true} />
                  <span>{t('nav.impact')}</span>
                </NavLink>
              )}

              <NavLink
                to="/about"
                className={({ isActive }) =>
                  `touch-target inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-white text-emerald-950 font-bold'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`
                }
              >
                <Info className="h-4 w-4 shrink-0" aria-hidden={true} />
                <span>{t('nav.about')}</span>
              </NavLink>

              <NavLink
                to="/onboarding"
                className={({ isActive }) =>
                  `touch-target inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-white text-emerald-950 font-bold'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`
                }
              >
                <UserCog className="h-4 w-4 shrink-0" aria-hidden={true} />
                <span>{t('nav.profile')}</span>
              </NavLink>
            </div>
          </nav>
        </div>
      </header>

      {/* Status Banners */}
      <OfflineBanner />
      <DemoBanner />
      <InstallPrompt />

      {/* Main Content Area */}
      <main
        className={
          hideBottomNav
            ? 'mx-auto max-w-3xl px-3 py-4 pb-10 sm:px-4'
            : 'mx-auto max-w-3xl px-3 py-4 pb-28 sm:px-4'
        }
      >
        {children}
      </main>

      {/* Live Voqalize Voice Button (unobtrusive; offline fallback remains in pages) */}
      {!hideBottomNav && <VoqalizeVoiceButton />}

      {/* Sticky Bottom Navigation (5 large >= 48px touch targets) */}
      {!hideBottomNav && (
        <nav
          aria-label="Primary navigation"
          className={
            hc
              ? 'km-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t-4 border-black bg-white shadow-lg'
              : 'km-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-emerald-200 bg-white/95 backdrop-blur shadow-lg'
          }
        >
          <div className="mx-auto grid max-w-3xl grid-cols-5 gap-1 px-1.5 py-1.5">
            {BOTTOM_TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  end={tab.to === '/'}
                  className={({ isActive }) => {
                    if (hc) {
                      return `touch-target-lg flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-center text-xs font-bold transition-colors ${
                        isActive
                          ? 'border-2 border-black bg-black text-yellow-300'
                          : 'border border-transparent text-black hover:border-black'
                      }`;
                    }
                    return `touch-target-lg flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-center text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-emerald-700 text-white shadow-xs font-bold'
                        : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-900'
                    }`;
                  }}
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden={true} />
                  <span className="line-clamp-1 leading-tight">{t(tab.labelKey)}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}

export default Layout;
