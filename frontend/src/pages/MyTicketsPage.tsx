import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  QrCode,
  Calendar,
  MapPin,
  Clock,
  Upload,
  XCircle,
  CheckCircle2,
  AlertCircle,
  Ticket,
  ArrowUpRight,
  FileCheck2,
} from 'lucide-react';
import type { PaymentStatus, RegistrationWithDetails } from '../types';
import { registrationService } from '../services';
import { useAuth } from '../context/AuthContext';
import { PageTransition } from '../components/PageTransition';
import { EventBanner } from '../components/EventBanner';
import { PaymentStatusBadge } from '../components/StatusBadge';
import { QrTicketModal } from '../components/QrTicketModal';
import { PaymentProofModal } from '../components/PaymentProofModal';
import { ConfirmCancelModal } from '../components/ConfirmCancelModal';
import {
  formatDateTime,
  formatEventTime,
  formatRupiah,
  formatShortDate,
  getRemainingDeadlineText,
} from '../utils/format';

type TicketTabFilter = 'all' | PaymentStatus;

const TAB_ITEMS: { value: TicketTabFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'free', label: 'Gratis' },
  { value: 'verified', label: 'Terverifikasi' },
  { value: 'pending', label: 'Pending' },
  { value: 'rejected', label: 'Ditolak' },
  { value: 'cancelled', label: 'Dibatalkan' },
  { value: 'expired', label: 'Kedaluwarsa' },
];

export function MyTicketsPage() {
  const { user } = useAuth();
  const [registrations, setRegistrations] = useState<RegistrationWithDetails[]>([]);
  const [activeTab, setActiveTab] = useState<TicketTabFilter>('all');
  const [isLoading, setIsLoading] = useState(true);

  const [qrModalReg, setQrModalReg] = useState<RegistrationWithDetails | null>(null);
  const [proofModalTarget, setProofModalTarget] = useState<{
    reg: RegistrationWithDetails;
    mode: 'upload' | 'reupload';
  } | null>(null);
  const [cancelTarget, setCancelTarget] = useState<RegistrationWithDetails | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadRegistrations = useCallback(async () => {
    if (!user || user.role !== 'participant') {
      setRegistrations([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await registrationService.getUserRegistrations();
      setRegistrations(data);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal memuat daftar tiket Anda.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadRegistrations();
  }, [loadRegistrations]);

  const countsByStatus = useMemo(() => {
    const counts: Record<TicketTabFilter, number> = {
      all: registrations.length,
      free: 0,
      pending: 0,
      verified: 0,
      rejected: 0,
      cancelled: 0,
      expired: 0,
    };
    for (const r of registrations) {
      counts[r.payment_status] += 1;
    }
    return counts;
  }, [registrations]);

  const filteredRegistrations = useMemo(() => {
    if (activeTab === 'all') return registrations;
    return registrations.filter((r) => r.payment_status === activeTab);
  }, [registrations, activeTab]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget || !user) return;
    setFeedback(null);
    setIsCancelling(true);
    try {
      await registrationService.cancelRegistration(cancelTarget.id);
      await loadRegistrations();
      setCancelTarget(null);
      setFeedback({
        type: 'success',
        message: `Pendaftaran "${cancelTarget.event.title}" berhasil dibatalkan dan kuota kursi telah dikembalikan.`,
      });
    } catch (err) {
      setCancelTarget(null);
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal membatalkan pendaftaran.',
      });
    } finally {
      setIsCancelling(false);
    }
  };

  const handleProofModalSubmit = async (file: File) => {
    if (!proofModalTarget || !user) return;
    setFeedback(null);
    await registrationService.uploadPaymentProof(proofModalTarget.reg.id, file);
    await loadRegistrations();
    const title = proofModalTarget.reg.event.title;
    const mode = proofModalTarget.mode;
    setProofModalTarget(null);
    setFeedback({
      type: 'success',
      message:
        mode === 'reupload'
          ? `Bukti bayar baru untuk "${title}" berhasil dikirim. Status tiket kini menunggu verifikasi panitia.`
          : `Bukti bayar untuk "${title}" berhasil diunggah dan menunggu verifikasi panitia.`,
    });
  };

  if (user?.role === 'admin') {
    return (
      <PageTransition className="mx-auto max-w-2xl px-4 py-14 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-lg font-bold text-slate-800">Halaman Khusus Akun Peserta</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Anda sedang masuk sebagai Admin Panitia. Kelola pendaftaran peserta melalui Dashboard
            Admin.
          </p>
          <Link
            to="/admin/registrations"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Buka Manajemen Peserta
          </Link>
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
      {/* Page Title */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800">Tiket Saya</h1>
          <p className="mt-1 text-sm text-slate-500">
            Pantau status verifikasi pembayaran, akses E-Ticket QR Code, atau kelola pendaftaran
            Anda.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
        >
          <span>Jelajahi Event Lain</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-teal-600" />
        </Link>
      </div>

      {/* Status Filter Tabs */}
      <div className="mt-6 flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 no-scrollbar">
        {TAB_ITEMS.map((tab) => {
          const isActive = activeTab === tab.value;
          const count = countsByStatus[tab.value];
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => setActiveTab(tab.value)}
              className={`inline-flex shrink-0 min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                  isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`mt-5 flex items-start gap-2.5 rounded-2xl border p-4 text-xs sm:text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-rose-200 bg-rose-50 text-rose-600'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Tickets List */}
      <div className="mt-6">
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-40 w-full rounded-2xl border border-slate-200 bg-white p-5 animate-pulse"
              />
            ))}
          </div>
        ) : filteredRegistrations.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Ticket className="h-6 w-6" />
            </div>
            <h2 className="text-base font-bold text-slate-800">
              {activeTab === 'all'
                ? 'Belum ada tiket terdaftar'
                : 'Tidak ada tiket pada status ini'}
            </h2>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              {activeTab === 'all'
                ? 'Pilih seminar atau workshop dari katalog event untuk mendapatkan E-Ticket QR Code Anda.'
                : 'Silakan pilih tab status lainnya untuk melihat daftar tiket Anda.'}
            </p>
            {activeTab === 'all' ? (
              <Link
                to="/"
                className="mt-5 inline-flex items-center justify-center rounded-xl bg-teal-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-teal-700"
              >
                Lihat Katalog Event
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className="mt-5 inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Tampilkan Semua Tiket
              </button>
            )}
          </div>
        ) : (
          <motion.div
            initial="hidden"
            animate="visible"
            variants={{
              hidden: {},
              visible: {
                transition: { staggerChildren: 0.05 },
              },
            }}
            className="space-y-4"
          >
            {filteredRegistrations.map((reg) => {
              const isQrActive =
                Boolean(reg.ticket_code) &&
                (reg.payment_status === 'free' || reg.payment_status === 'verified');
              const isInactive =
                reg.payment_status === 'cancelled' || reg.payment_status === 'expired';
              const canCancel = !isInactive && reg.attendance === null;
              const isRejected = reg.payment_status === 'rejected';
              const isPendingNoProof =
                reg.payment_status === 'pending' && !reg.payment_proof_path;
              const isQuotaAvailableForReupload =
                reg.event.remaining_quota > 0 && reg.event.status === 'open';
              const deadline = getRemainingDeadlineText(reg.payment_deadline);
              const proofFilename = reg.payment_proof_path
                ? reg.payment_proof_path.split('/').pop() ?? null
                : null;

              return (
                <motion.article
                  key={reg.id}
                  variants={{
                    hidden: { opacity: 0, y: 10 },
                    visible: {
                      opacity: 1,
                      y: 0,
                      transition: { duration: 0.2, ease: 'easeOut' },
                    },
                  }}
                  className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition-colors ${
                    isInactive
                      ? 'border-slate-200 opacity-80'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row">
                    {/* Thumbnail */}
                    <Link
                      to={`/events/${reg.event.slug}`}
                      className="relative block h-40 sm:h-auto sm:w-52 shrink-0 bg-slate-100 overflow-hidden"
                    >
                      <EventBanner
                        src={reg.event.banner_url}
                        alt={reg.event.title}
                        className={`h-full w-full ${isInactive ? 'grayscale' : ''}`}
                      />
                      <span className="absolute left-3 top-3 rounded-full border border-slate-200 bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 backdrop-blur">
                        {formatRupiah(reg.event.price)}
                      </span>
                    </Link>

                    {/* Content */}
                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <PaymentStatusBadge status={reg.payment_status} />
                            {reg.attendance && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-600">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Hadir</span>
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-xs font-medium text-slate-500">
                            {reg.ticket_code ? `#${reg.ticket_code}` : 'Menunggu E-Ticket'}
                          </span>
                        </div>

                        <Link
                          to={`/events/${reg.event.slug}`}
                          className="mt-2.5 block text-base sm:text-lg font-bold text-slate-800 hover:text-teal-600 transition-colors"
                        >
                          {reg.event.title}
                        </Link>

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-teal-600" />
                            {formatShortDate(reg.event.event_date)} •{' '}
                            {formatEventTime(reg.event.event_date)}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {reg.event.location}
                          </span>
                        </div>

                        {/* Contextual Status Info Box */}
                        {reg.payment_status === 'pending' && (
                          <div className="mt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-700">
                            <div className="flex items-start gap-2">
                              <Clock className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                              <div>
                                <span className="font-semibold">
                                  {isPendingNoProof
                                    ? 'Belum mengunggah bukti bayar.'
                                    : 'Menunggu verifikasi admin.'}
                                </span>{' '}
                                {reg.payment_deadline && (
                                  <span>
                                    Batas waktu bayar:{' '}
                                    <strong>{formatDateTime(reg.payment_deadline)}</strong> (
                                    {deadline.label}).
                                  </span>
                                )}
                              </div>
                            </div>
                            {proofFilename && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 shrink-0">
                                <FileCheck2 className="h-3.5 w-3.5" />
                                <span className="max-w-[140px] truncate">{proofFilename}</span>
                              </span>
                            )}
                          </div>
                        )}

                        {isRejected && (
                          <div className="mt-3.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-xs text-rose-600">
                            <p className="font-semibold">Bukti pembayaran ditolak oleh panitia.</p>
                            {reg.rejection_reason && (
                              <p className="mt-0.5 font-medium text-rose-700">
                                Catatan panitia: &ldquo;{reg.rejection_reason}&rdquo;
                              </p>
                            )}
                            <p className="mt-0.5 text-rose-600/90">
                              {isQuotaAvailableForReupload
                                ? `Kuota masih tersedia (${reg.event.remaining_quota} kursi). Silakan unggah ulang bukti transfer yang jelas.`
                                : 'Mohon maaf, saat ini kuota event telah penuh sehingga tidak dapat mengunggah ulang bukti bayar.'}
                            </p>
                          </div>
                        )}

                        {reg.payment_status === 'cancelled' && (
                          <p className="mt-3 text-xs text-slate-500">
                            Pendaftaran ini telah dibatalkan dan kuota kursi telah dikembalikan ke
                            katalog event.
                          </p>
                        )}

                        {reg.payment_status === 'expired' && (
                          <p className="mt-3 text-xs text-slate-500">
                            Batas waktu pembayaran 24 jam telah berakhir tanpa unggahan bukti
                            transfer. Kuota kursi telah dikembalikan ke katalog event.
                          </p>
                        )}
                      </div>

                      {/* Actions Footer */}
                      <div className="mt-4 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 border-t border-slate-100 pt-3.5">
                        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
                          {isQrActive && (
                            <button
                              type="button"
                              onClick={() => setQrModalReg(reg)}
                              className="inline-flex min-h-[44px] sm:min-h-[38px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700"
                            >
                              <QrCode className="h-4 w-4" />
                              <span>Lihat E-Ticket QR</span>
                            </button>
                          )}

                          {isPendingNoProof && (
                            <button
                              type="button"
                              onClick={() => setProofModalTarget({ reg, mode: 'upload' })}
                              className="inline-flex min-h-[44px] sm:min-h-[38px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700"
                            >
                              <Upload className="h-3.5 w-3.5" />
                              <span>Unggah Bukti Bayar</span>
                            </button>
                          )}

                          {isRejected && (
                            <button
                              type="button"
                              disabled={!isQuotaAvailableForReupload}
                              onClick={() => setProofModalTarget({ reg, mode: 'reupload' })}
                              className="inline-flex min-h-[44px] sm:min-h-[38px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                            >
                              <Upload className="h-3.5 w-3.5" />
                              <span>Unggah Ulang Bukti Bayar</span>
                            </button>
                          )}

                          {isInactive &&
                            reg.event.remaining_quota > 0 &&
                            reg.event.status === 'open' && (
                              <Link
                                to={`/events/${reg.event.slug}`}
                                className="inline-flex min-h-[44px] sm:min-h-[38px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                <span>Daftar Kembali</span>
                                <ArrowUpRight className="h-3.5 w-3.5 text-teal-600" />
                              </Link>
                            )}
                        </div>

                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(reg)}
                            className="inline-flex min-h-[44px] sm:min-h-[38px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-rose-600 transition-colors hover:border-rose-200 hover:bg-rose-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Batalkan Pendaftaran</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </motion.div>
        )}
      </div>

      {/* Modal QR Code E-Ticket (aktif untuk `free` & `verified` dengan ticket_code) */}
      <QrTicketModal
        isOpen={qrModalReg !== null}
        registration={qrModalReg}
        user={user}
        onClose={() => setQrModalReg(null)}
      />

      {/* Modal Unggah / Unggah Ulang Bukti Pembayaran */}
      <PaymentProofModal
        isOpen={proofModalTarget !== null}
        mode={proofModalTarget?.mode ?? 'upload'}
        event={proofModalTarget?.reg.event ?? null}
        onClose={() => setProofModalTarget(null)}
        onSubmitProof={handleProofModalSubmit}
      />

      {/* Modal Konfirmasi Pembatalan Pendaftaran */}
      <ConfirmCancelModal
        isOpen={cancelTarget !== null}
        registration={cancelTarget}
        isSubmitting={isCancelling}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
      />
    </PageTransition>
  );
}
