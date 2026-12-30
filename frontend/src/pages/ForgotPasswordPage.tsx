import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Mail, KeyRound, Lock, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';
import { authService } from '../services';
import { PageTransition } from '../components/PageTransition';

export function ForgotPasswordPage() {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') ?? '';

  const [step, setStep] = useState<'request' | 'reset' | 'done'>(
    initialToken ? 'reset' : 'request'
  );
  const [email, setEmail] = useState('');
  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleRequestToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const result = await authService.requestPasswordReset(email);
      setInfoMessage(result.message);
      setStep('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses permintaan reset.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await authService.resetPassword(token, newPassword);
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PageTransition className="mx-auto max-w-lg px-4 sm:px-6 py-10 sm:py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-2">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke halaman masuk</span>
          </Link>
        </div>

        <div className="mb-4 text-center">
          <img
            src="/logo.png"
            alt="EventFlow Logo"
            className="mx-auto h-16 sm:h-20 w-auto object-contain mix-blend-multiply"
          />
        </div>

        {step === 'request' && (
          <>
            <div className="mb-6">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Lupa Password</h1>
              <p className="mt-1.5 text-sm text-slate-500">
                Masukkan email terdaftar Anda untuk membuat token pemulihan password (berlaku 30
                menit, sekali pakai).
              </p>
            </div>

            {error && (
              <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs sm:text-sm text-rose-600">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleRequestToken} className="space-y-4">
              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Email Terdaftar
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@instansi.ac.id"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-base md:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[44px] w-full rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:opacity-60"
              >
                {isSubmitting ? 'Mengirim...' : 'Kirim Tautan Pemulihan'}
              </button>
            </form>
          </>
        )}

        {step === 'reset' && (
          <>
            <div className="mb-5">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Atur Password Baru</h1>
              <p className="mt-1.5 text-sm text-slate-500">
                Masukkan token reset yang dikirim ke email Anda (atau lihat log console server
                backend saat mode development).
              </p>
            </div>

            {infoMessage && (
              <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-700">
                {infoMessage}
              </div>
            )}

            {error && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs sm:text-sm text-rose-600">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label
                  htmlFor="reset-token"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Reset Token
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="reset-token"
                    type="text"
                    required
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Tempel token pemulihan 64 karakter..."
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 font-mono text-base md:text-xs text-slate-700 placeholder:font-sans placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="new-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Password Baru
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="new-password"
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-base md:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[44px] w-full rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:opacity-60"
              >
                {isSubmitting ? 'Menyimpan...' : 'Simpan Password Baru'}
              </button>
            </form>
          </>
        )}

        {step === 'done' && (
          <div className="py-4 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-800">Password Diperbarui</h1>
            <p className="mt-2 text-sm text-slate-500">
              Password akun Anda berhasil diubah. Silakan masuk menggunakan password baru Anda.
            </p>
            <Link
              to="/login"
              className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700"
            >
              Masuk ke Akun
            </Link>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
