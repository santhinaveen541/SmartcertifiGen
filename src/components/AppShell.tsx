import { useState } from 'react';
import {
  Award,
  FilePlus2,
  Files,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type { AdminUser, AppView } from '../types';

interface AppShellProps {
  activeView: AppView;
  user: AdminUser;
  orgName: string;
  onNavigate: (view: AppView) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'generator', label: 'Generate', icon: FilePlus2 },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
  { id: 'certificates', label: 'Certificates', icon: Files },
  { id: 'settings', label: 'Admin & Logs', icon: Settings },
];

const VIEW_TITLES: Record<AppView, string> = {
  landing: 'CertiGlass',
  login: 'Sign In',
  dashboard: 'Dashboard Overview',
  generator: 'Certificate Studio',
  students: 'Student Management',
  templates: 'Template Library',
  certificates: 'Issued Certificates',
  settings: 'Organization & Activity',
};

export function AppShell({ activeView, user, orgName, onNavigate, onLogout, children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const initials = user.fullName
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return (
    <div className="relative z-10 flex min-h-screen gap-5 p-3 sm:p-5">
      {/* Desktop Floating Glass Sidebar */}
      <aside
        aria-label="Sidebar navigation"
        className="glass-nav sticky top-5 hidden h-[calc(100vh-2.5rem)] w-64 shrink-0 flex-col justify-between rounded-3xl p-5 lg:flex"
      >
        <div>
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-3 px-1 text-left cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25">
              <Award className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-base font-bold tracking-tight text-slate-900">CertiGlass</p>
              <p className="truncate text-[11px] text-slate-500">{orgName}</p>
            </div>
          </button>

          <nav className="mt-8 space-y-1.5" aria-label="Workspace">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-500/15 to-violet-500/10 text-indigo-700 shadow-xs ring-1 ring-indigo-500/20'
                      : 'text-slate-600 hover:bg-white/65 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Profile & Logout */}
        <div className="border-t border-slate-200/70 pt-4">
          <div className="flex items-center gap-3 px-1">
            {user.avatarUrl && !avatarFailed ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-10 w-10 rounded-full object-cover ring-2 ring-white"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                {initials || 'AD'}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{user.fullName}</p>
              <p className="truncate text-xs text-slate-500">{user.role}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-white/60 px-3 py-2 text-xs font-semibold text-slate-700 ring-1 ring-slate-200/80 transition-colors hover:bg-rose-50 hover:text-rose-700 hover:ring-rose-200 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="glass-strong flex h-full w-72 flex-col justify-between p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
                    <Award className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="text-base font-bold text-slate-900">CertiGlass</span>
                </div>
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-white cursor-pointer"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <nav className="mt-7 space-y-1.5" aria-label="Mobile workspace">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium cursor-pointer ${
                        isActive
                          ? 'bg-indigo-500/15 text-indigo-700'
                          : 'text-slate-700 hover:bg-white/70'
                      }`}
                    >
                      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/80 py-2.5 text-sm font-semibold text-rose-600 ring-1 ring-slate-200 cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign Out
            </button>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <header className="glass-nav flex items-center justify-between gap-4 rounded-2xl px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="btn-liquid-secondary rounded-xl p-2 lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              {VIEW_TITLES[activeView]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeView !== 'generator' && (
              <button
                type="button"
                onClick={() => handleNav('generator')}
                className="btn-liquid-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer sm:text-sm"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                <span>Quick Generate</span>
              </button>
            )}
          </div>
        </header>

        <main className="min-w-0 flex-1 fade-slide-in">{children}</main>
      </div>
    </div>
  );
}
