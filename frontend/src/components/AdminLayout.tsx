import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard,
  CalendarRange,
  ClipboardCheck,
  QrCode,
  Menu,
  X,
  LogOut,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { adminService } from '../services';

export const ADMIN_DATA_CHANGED_EVENT = 'eventflow:admin-data-changed';

export function notifyAdminDataChanged(): void {
  window.dispatchEvent(new CustomEvent(ADMIN_DATA_CHANGED_EVENT));
}

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  const syncPendingCount = useCallback(async () => {
    const count = await adminService.getPendingRegistrationsCount();
    setPendingCount(count);
  }, []);

  useEffect(() => {
    void syncPendingCount();
    setDrawerOpen(false);
  }, [location.pathname, location.search, syncPendingCount]);

  useEffect(() => {
    const handleDataChanged = () => {
      void syncPendingCount();
    };
    window.addEventListener(ADMIN_DATA_CHANGED_EVENT, handleDataChanged);
    return () => window.removeEventListener(ADMIN_DATA_CHANGED_EVENT, handleDataChanged);
  }, [syncPendingCount]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    {
      to: '/admin',
      end: true,
      label: 'Ringkasan',
      shortLabel: 'Ringkasan',
      Icon: LayoutDashboard,
      badge: null,
    },
    {
      to: '/admin/events',
      end: false,
      label: 'Manajemen Event',
      shortLabel: 'Event',
      Icon: CalendarRange,
      badge: null,
    },
    {
      to: '/admin/registrations',
      end: false,
      label: 'Peserta & Verifikasi',
      shortLabel: 'Verifikasi',
      Icon: ClipboardCheck,
      badge: pendingCount > 0 ? pendingCount : null,
    },
    {
      to: '/admin/scanner',
      end: false,
      label: 'QR Check-in',
      shortLabel: 'Scanner',
      Icon: QrCode,
      badge: null,
    },
  ];

  const renderSidebarLinks = (onSelect?: () => void) => (
    <div className="space-y-1">
      {navItems.map((item) => {
        const Icon = item.Icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onSelect}
            className={({ isActive }) =>
              `flex min-h-[44px] items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-teal-50 text-teal-600'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800'
              }`
            }
          >
            <span className="flex items-center gap-3">
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </span>
            {item.badge !== null && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-100 px-1.5 text-[11px] font-bold text-amber-700">
                {item.badge}
              </span>
            )}
          </NavLink>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-800 overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-slate-200 bg-white sticky top-0 h-screen">
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <Link to="/admin" className="flex items-center gap-2" aria-label="EventFlow Admin">
            <img
              src="/logo.png"
              alt="EventFlow Logo"
              className="h-12 w-auto object-contain mix-blend-multiply"
            />
            <span className="rounded-md border border-teal-200/80 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-600">
              Admin
            </span>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6">
          <div>
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Menu Utama
            </p>
            {renderSidebarLinks()}
          </div>

          <div className="border-t border-slate-200 pt-5">
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Pintasan
            </p>
            <div className="space-y-1">
              <Link
                to="/"
                className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-800"
              >
                <span>Katalog Publik</span>
                <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
              </Link>
            </div>
          </div>
        </div>

        {/* Admin User Footer */}
        <div className="border-t border-slate-200 p-4 space-y-3">
          {user && (
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-600/10 text-teal-600">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-slate-800">{user.name}</p>
                <p className="truncate text-[11px] text-slate-500">{user.email}</p>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar dari Admin</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur lg:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu admin"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/admin" className="flex items-center gap-2" aria-label="EventFlow Panel Admin">
              <img
                src="/logo.png"
                alt="EventFlow Logo"
                className="h-11 w-auto object-contain mix-blend-multiply"
              />
              <span className="rounded-md border border-teal-200/80 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-600">
                Admin
              </span>
            </Link>
          </div>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-800"
          >
            <span>Publik</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </header>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {drawerOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => setDrawerOpen(false)}
                className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
              />
              <motion.aside
                initial={{ x: -290 }}
                animate={{ x: 0 }}
                exit={{ x: -290 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="relative z-10 flex h-full w-72 flex-col bg-white shadow-xl"
              >
                <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
                  <div className="flex items-center gap-2">
                    <img
                      src="/logo.png"
                      alt="EventFlow Logo"
                      className="h-11 w-auto object-contain mix-blend-multiply"
                    />
                    <span className="rounded-md border border-teal-200/80 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-600">
                      Admin
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6">
                  {renderSidebarLinks(() => setDrawerOpen(false))}
                  <div className="border-t border-slate-200 pt-4 space-y-1">
                    <Link
                      to="/"
                      onClick={() => setDrawerOpen(false)}
                      className="flex min-h-[44px] items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
                    >
                      <span>Lihat Katalog Publik</span>
                      <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                    </Link>
                  </div>
                </div>

                <div className="border-t border-slate-200 p-4 space-y-3">
                  {user && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                      <p className="text-xs font-semibold text-slate-800">{user.name}</p>
                      <p className="text-[11px] text-slate-500">{user.email}</p>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Keluar</span>
                  </button>
                </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Page Body */}
        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
          <div className="mx-auto max-w-[1400px]">
            <Outlet />
          </div>
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Navigasi bawah admin"
          className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          <div className="grid grid-cols-4 h-16">
            {navItems.map((item) => {
              const Icon = item.Icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                      isActive ? 'text-teal-600' : 'text-slate-500 hover:text-slate-800'
                    }`
                  }
                >
                  <div className="relative">
                    <Icon className="h-5 w-5" />
                    {item.badge !== null && (
                      <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span>{item.shortLabel}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
