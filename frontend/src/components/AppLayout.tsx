import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Calendar,
  Ticket,
  User as UserIcon,
  ShieldCheck,
  LogIn,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserAvatar } from './UserAvatar';

export function AppLayout() {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  // Di halaman detail event mobile, Sticky Bottom Action Bar menggantikan bottom nav
  const isEventDetailPage = location.pathname.startsWith('/events/');
  const isProfilePage = location.pathname === '/profile';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800 overflow-x-hidden">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6 lg:gap-8 min-w-0">
            <Link to="/" className="flex items-center shrink-0 group" aria-label="EventFlow Beranda">
              <img
                src="/logo.png"
                alt="EventFlow Logo"
                className="h-11 sm:h-14 w-auto object-contain mix-blend-multiply transition-transform duration-150 group-hover:scale-[1.03]"
              />
              <span className="sr-only">EventFlow</span>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-teal-50 text-teal-600'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                  }`
                }
              >
                Katalog Event
              </NavLink>
              <NavLink
                to="/my-tickets"
                className={({ isActive }) =>
                  `rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-teal-50 text-teal-600'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                  }`
                }
              >
                Tiket Saya
              </NavLink>
              {user?.role === 'admin' && (
                <NavLink
                  to="/admin"
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-teal-50 text-teal-600'
                        : 'text-teal-600 hover:bg-teal-50'
                    }`
                  }
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Dashboard Admin</span>
                </NavLink>
              )}
            </nav>
          </div>

          {/* Right Auth Area: Tombol Avatar Profil Bulat di Pojok Kanan Atas */}
          <div className="flex items-center gap-2 shrink-0">
            {isAuthenticated && user ? (
              <Link
                to="/profile"
                title={`Profil ${user.name}`}
                aria-label={`Buka profil ${user.name}`}
                className={`group inline-flex items-center gap-2.5 rounded-full p-1 sm:pr-3.5 transition-all ${
                  isProfilePage
                    ? 'bg-teal-50 ring-2 ring-teal-600/30'
                    : 'hover:bg-slate-100 sm:border sm:border-slate-200 sm:bg-slate-50/80'
                }`}
              >
                <UserAvatar
                  name={user.name}
                  avatarUrl={user.avatar_url}
                  size="sm"
                  className={
                    isProfilePage
                      ? 'ring-2 ring-teal-600 ring-offset-1'
                      : 'transition-transform duration-150 group-hover:scale-[1.04]'
                  }
                />
                <div className="hidden sm:block text-left min-w-0">
                  <p className="text-xs font-semibold text-slate-800 leading-tight max-w-[140px] truncate">
                    {user.name}
                  </p>
                  <p className="text-[10px] text-slate-500 leading-tight">
                    {user.role === 'admin' ? 'Admin Panitia' : 'Peserta'}
                  </p>
                </div>
              </Link>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  to="/login"
                  className="inline-flex min-h-[40px] items-center rounded-lg px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-800"
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  className="inline-flex min-h-[40px] items-center rounded-lg bg-teal-600 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-white shadow-sm transition-colors hover:bg-teal-700"
                >
                  Daftar
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-24 md:pb-12">
        <Outlet />
      </main>

      {/* Desktop Footer */}
      <footer className="hidden md:block border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 py-5 text-xs text-slate-500">
          <p>© 2027 EventFlow — Platform Manajemen Pendaftaran Event &amp; Seminar.</p>
          <p className="text-slate-400">Terhubung ke EventFlow REST API &amp; MySQL</p>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      {!isEventDetailPage && (
        <nav
          aria-label="Navigasi seluler"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-3 h-16">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-teal-600' : 'text-slate-500 hover:text-slate-800'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-0 inset-x-6 h-0.5 rounded-full bg-teal-600" />
                  )}
                  <Calendar className="h-5 w-5" />
                  <span>Katalog</span>
                </>
              )}
            </NavLink>

            <NavLink
              to="/my-tickets"
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-teal-600' : 'text-slate-500 hover:text-slate-800'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-0 inset-x-6 h-0.5 rounded-full bg-teal-600" />
                  )}
                  <Ticket className="h-5 w-5" />
                  <span>Tiket Saya</span>
                </>
              )}
            </NavLink>

            {isAuthenticated ? (
              user?.role === 'admin' ? (
                <NavLink
                  to="/admin"
                  className={({ isActive }) =>
                    `relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                      isActive ? 'text-teal-600' : 'text-slate-500 hover:text-slate-800'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span className="absolute top-0 inset-x-6 h-0.5 rounded-full bg-teal-600" />
                      )}
                      <ShieldCheck className="h-5 w-5 text-teal-600" />
                      <span>Admin</span>
                    </>
                  )}
                </NavLink>
              ) : (
                <NavLink
                  to="/profile"
                  className={({ isActive }) =>
                    `relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                      isActive ? 'text-teal-600' : 'text-slate-500 hover:text-slate-800'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span className="absolute top-0 inset-x-6 h-0.5 rounded-full bg-teal-600" />
                      )}
                      <UserIcon className="h-5 w-5" />
                      <span>Profil</span>
                    </>
                  )}
                </NavLink>
              )
            ) : (
              <NavLink
                to="/login"
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                    isActive ||
                    location.pathname === '/register' ||
                    location.pathname === '/forgot-password'
                      ? 'text-teal-600'
                      : 'text-slate-500 hover:text-slate-800'
                  }`
                }
              >
                {({ isActive }) => {
                  const active =
                    isActive ||
                    location.pathname === '/register' ||
                    location.pathname === '/forgot-password';
                  return (
                    <>
                      {active && (
                        <span className="absolute top-0 inset-x-6 h-0.5 rounded-full bg-teal-600" />
                      )}
                      <LogIn className="h-5 w-5" />
                      <span>Akun</span>
                    </>
                  );
                }}
              </NavLink>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
