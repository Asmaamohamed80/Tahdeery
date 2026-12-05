import { useState } from 'react';
import { Globe, Menu, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Lang } from '../types';
import { t } from '../i18n';

export type AppView = 'home' | 'curriculum' | 'library' | 'kids' | 'teachers' | 'ielts';

interface HeaderProps {
  lang: Lang;
  onToggleLang: () => void;
  activeView: AppView;
  onNavigateView: (view: AppView) => void;
  onNavigateSection: (sectionId: string) => void;
  logoDataUrl?: string;
  user: User | null;
  isAdmin: boolean;
  onOpenAdmin: () => void;
  onSignIn: () => void;
}

export function Header({
  lang,
  onToggleLang,
  activeView,
  onNavigateView,
  onNavigateSection,
  logoDataUrl,
  user,
  isAdmin,
  onOpenAdmin,
  onSignIn,
}: HeaderProps) {
  const labels = t(lang);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{
    key: string;
    label: string;
    isActive: boolean;
    onClick: () => void;
  }> = [
    {
      key: 'curriculum',
      label: lang === 'ar' ? 'المناهج والأوراق' : 'Curriculum',
      isActive: activeView === 'curriculum',
      onClick: () => onNavigateView('curriculum'),
    },
    {
      key: 'library',
      label: lang === 'ar' ? 'الأدب والقصص واللغات' : 'Lit, Stories & Languages',
      isActive: activeView === 'library',
      onClick: () => onNavigateView('library'),
    },
    {
      key: 'kids',
      label: lang === 'ar' ? 'نادي الأطفال' : 'Kids Zone',
      isActive: activeView === 'kids',
      onClick: () => onNavigateView('kids'),
    },
    {
      key: 'teachers',
      label: lang === 'ar' ? 'المعلم والكورسات' : 'Teachers & Courses',
      isActive: activeView === 'teachers',
      onClick: () => onNavigateView('teachers'),
    },
    {
      key: 'ielts',
      label: lang === 'ar' ? 'اختبارات IELTS' : 'IELTS Hub',
      isActive: activeView === 'ielts',
      onClick: () => onNavigateView('ielts'),
    },
  ];

  return (
    <header className="sticky top-0 z-40 w-full max-w-full overflow-x-clip bg-white/95 backdrop-blur border-b border-slate-200/90">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
        {/* Zone 1: Clean Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            onNavigateView('home');
            setMobileOpen(false);
          }}
          className="min-w-0 inline-flex items-center gap-2 text-base sm:text-xl font-extrabold tracking-tight text-slate-900 hover:text-sky-900 transition-colors"
        >
          {logoDataUrl && (
            <img
              src={logoDataUrl}
              alt={labels.brandName}
              referrerPolicy="no-referrer"
              className="h-6 sm:h-7 w-auto max-w-[32px] object-contain rounded shrink-0"
            />
          )}
          <span className="truncate">{labels.brandName}</span>
        </button>

        {/* Zone 2: 5 Calm Single-Line Navigation Links */}
        <nav
          aria-label={lang === 'ar' ? 'التنقل الرئيسي' : 'Primary navigation'}
          className="hidden lg:flex items-center gap-6 text-sm font-semibold"
        >
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              className={`relative py-1.5 transition-colors whitespace-nowrap shrink-0 ${
                item.isActive
                  ? 'text-sky-900'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <span>{item.label}</span>
              {item.isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-sky-800 rounded-full"
                />
              )}
            </button>
          ))}
        </nav>

        {/* Zone 3: Language Switch + Primary Action + Mobile Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
            className="inline-flex items-center gap-1 px-2 sm:px-3 py-2 text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-sky-900 shrink-0" />
            <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
          </button>

          {isAdmin ? (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white bg-sky-900 rounded-xl shadow-[0_3px_0_0_rgba(12,74,110,0.45)] hover:bg-sky-800 active:translate-y-px transition-all whitespace-nowrap shrink-0"
            >
              {labels.adminControlBtn}
            </button>
          ) : user ? (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-slate-900 bg-slate-100 border border-slate-200 rounded-xl hover:bg-slate-200 active:translate-y-px transition-all whitespace-nowrap shrink-0 truncate max-w-[88px] sm:max-w-[160px]"
            >
              {user.displayName || user.email}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white bg-sky-900 rounded-xl shadow-[0_3px_0_0_rgba(12,74,110,0.45)] hover:bg-sky-800 active:translate-y-px transition-all whitespace-nowrap shrink-0"
            >
              <span className="sm:hidden">{lang === 'ar' ? 'دخول' : 'Sign In'}</span>
              <span className="hidden sm:inline">{labels.signInBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={lang === 'ar' ? 'فتح القائمة' : 'Toggle menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden p-1.5 sm:p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Clean Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1.5 shadow-lg">
          <button
            type="button"
            onClick={() => {
              onNavigateView('home');
              setMobileOpen(false);
            }}
            className={`w-full text-start px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
              activeView === 'home'
                ? 'bg-sky-50 text-sky-900'
                : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            {lang === 'ar' ? 'الصفحة الرئيسية' : 'Home'}
          </button>
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                item.onClick();
                setMobileOpen(false);
              }}
              className={`w-full text-start px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                item.isActive
                  ? 'bg-sky-50 text-sky-900'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              onNavigateSection('about');
              setMobileOpen(false);
            }}
            className="w-full text-start px-3.5 py-2.5 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            {lang === 'ar' ? 'عن الأكاديمية وتواصل' : 'About & Contact'}
          </button>
        </div>
      )}
    </header>
  );
}
