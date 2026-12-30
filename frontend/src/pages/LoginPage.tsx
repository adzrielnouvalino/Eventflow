import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, Lock, AlertCircle, UserCheck, ShieldCheck, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageTransition } from '../components/PageTransition';
import type { UserRole } from '../types';

export function LoginPage() {
  const { login, loginAsDemoRole } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/';

  const [email, setEmail] = useState('peserta@eventflow.id');
  const [password, setPassword] = useState('peserta1234');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const loggedIn = await login(email, password);
      const destination =
        loggedIn.role === 'admin' && redirectTo === '/' ? '/admin' : redirectTo;
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat masuk.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickDemoLogin = async (role: UserRole) => {
    setError(null);
    setIsSubmitting(true);
    try {
      await loginAsDemoRole(role);
      const defaultDest = role === 'admin' ? '/admin' : '/my-tickets';
      navigate(redirectTo === '/' ? defaultDest : redirectTo, {
        replace: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk dengan akun demo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PageTransition className="mx-auto max-w-lg px-4 sm:px-6 py-10 sm:py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-sm">
        <div className="mb-6 text-center">
          <img
            src="/logo.png"
            alt="EventFlow Logo"
            className="mx-auto mb-3 h-20 sm:h-24 w-auto object-contain mix-blend-multiply"
          />
          <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Masuk ke Akun Anda</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Kelola pendaftaran seminar dan akses E-Ticket QR Code Anda.
          </p>
        </div>

        {/* Pintasan masuk cepat menggunakan akun seed database */}
        <div className="mb-6 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="text-xs font-medium text-slate-500 mb-2.5">
            Masuk Cepat Akun Seed (Development):
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleQuickDemoLogin('participant')}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-teal-600/30 bg-white px-3 py-2 text-xs font-semibold text-teal-600 transition-colors hover:bg-teal-50 disabled:opacity-50"
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>Sebagai Peserta</span>
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleQuickDemoLogin('admin')}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-slate-500" />
              <span>Sebagai Admin</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs sm:text-sm text-rose-600">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Alamat Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@instansi.ac.id"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-base md:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-xs font-semibold text-slate-700">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-teal-600 hover:text-teal-700"
              >
                Lupa password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-base md:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span>{isSubmitting ? 'Memproses...' : 'Masuk Sekarang'}</span>
            {!isSubmitting && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-5 text-center text-xs sm:text-sm text-slate-500">
          Belum memiliki akun peserta?{' '}
          <Link to="/register" className="font-semibold text-teal-600 hover:text-teal-700">
            Daftar Akun Baru
          </Link>
        </div>
      </div>
    </PageTransition>
  );
}
