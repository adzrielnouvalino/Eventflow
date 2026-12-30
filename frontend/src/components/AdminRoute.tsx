import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * Proteksi route khusus role `admin` (`/admin/*`).
 * - Menunggu pengecekan sesi cookie (`GET /api/auth/me`) selesai terlebih dahulu
 * - Guest (belum login) diarahkan ke `/login?redirect=...`
 * - Participant (bukan admin) diarahkan kembali ke katalog `/`
 */
export function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-2.5 text-sm text-slate-500">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-teal-600" />
          <span>Memverifikasi akses admin...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    const redirectTarget = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirectTarget}`} replace />;
  }

  if (user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
