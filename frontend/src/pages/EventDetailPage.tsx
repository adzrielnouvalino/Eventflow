import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Users,
  CheckCircle2,
  AlertCircle,
  Ticket,
  ShieldCheck,
  Upload,
  Bookmark,
} from 'lucide-react';
import type { EventWithQuota, Registration } from '../types';
import {
  bookmarkService,
  eventService,
  ProofUploadPartialError,
  registrationService,
} from '../services';
import { useAuth } from '../context/AuthContext';
import { PageTransition } from '../components/PageTransition';
import { EventBanner } from '../components/EventBanner';
import { PaymentStatusBadge, QuotaIndicator } from '../components/StatusBadge';
import { PaymentProofModal } from '../components/PaymentProofModal';
import {
  formatDateTime,
  formatEventDate,
  formatEventTime,
  formatRupiah,
  getRemainingDeadlineText,
} from '../utils/format';

export function EventDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [event, setEvent] = useState<EventWithQuota | null>(null);
  const [userReg, setUserReg] = useState<Registration | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmittingFree, setIsSubmittingFree] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadModalMode, setUploadModalMode] = useState<'register' | 'upload' | 'reupload'>(
    'register'
  );
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isTogglingBookmark, setIsTogglingBookmark] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadDetail = useCallback(async () => {
    if (!slug) return;
    setIsLoading(true);
    try {
      const eventData = await eventService.getEventBySlug(slug);
      setEvent(eventData);
      if (eventData && user && user.role === 'participant') {
        const reg = await registrationService.getUserRegistrationForEvent(eventData.id);
        setUserReg(reg);
      } else {
        setUserReg(null);
      }
      if (eventData && isAuthenticated) {
        try {
          const savedList = await bookmarkService.getBookmarks();
          setIsBookmarked(savedList.some((b) => b.id === eventData.id));
        } catch {
          setIsBookmarked(false);
        }
      } else {
        setIsBookmarked(false);
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal memuat detail event.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [slug, user, isAuthenticated]);

  const handleToggleBookmark = async () => {
    if (!event || !isAuthenticated || isTogglingBookmark) return;
    const prev = isBookmarked;
    setIsTogglingBookmark(true);
    setIsBookmarked(!prev);
    try {
      if (prev) {
        await bookmarkService.removeBookmark(event.id);
      } else {
        await bookmarkService.addBookmark(event.id);
      }
    } catch {
      setIsBookmarked(prev);
    } finally {
      setIsTogglingBookmark(false);
    }
  };

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleRegisterClick = async () => {
    if (!event) return;
    setFeedback(null);

    if (!isAuthenticated || !user) {
      navigate(`/login?redirect=${encodeURIComponent(`/events/${event.slug}`)}`);
      return;
    }

    if (user.role !== 'participant') {
      setFeedback({
        type: 'error',
        message: 'Pendaftaran event hanya tersedia untuk akun Peserta.',
      });
      return;
    }

    if (event.price === 0) {
      setIsSubmittingFree(true);
      try {
        const created = await registrationService.registerForEvent({
          eventId: event.id,
        });
        setUserReg(created);
        setEvent(created.event);
        setFeedback({
          type: 'success',
          message:
            'Pendaftaran berhasil! E-Ticket QR Code Anda telah aktif dan siap digunakan.',
        });
      } catch (err) {
        setFeedback({
          type: 'error',
          message: err instanceof Error ? err.message : 'Gagal mendaftar event.',
        });
      } finally {
        setIsSubmittingFree(false);
      }
    } else {
      setUploadModalMode('register');
      setIsUploadModalOpen(true);
    }
  };

  const handleOpenUploadModal = (mode: 'upload' | 'reupload') => {
    setFeedback(null);
    setUploadModalMode(mode);
    setIsUploadModalOpen(true);
  };

  const handlePaidProofSubmit = async (file: File) => {
    if (!event || !user) return;

    // Jika registrasi sudah terbentuk (re-upload pasca rejected, atau unggah susulan saat pending)
    if ((uploadModalMode === 'reupload' || uploadModalMode === 'upload') && userReg) {
      const updated = await registrationService.uploadPaymentProof(userReg.id, file);
      setUserReg(updated);
      setEvent(updated.event);
      setIsUploadModalOpen(false);
      setFeedback({
        type: 'success',
        message:
          uploadModalMode === 'reupload'
            ? 'Bukti pembayaran baru berhasil diunggah. Status pendaftaran kembali menunggu verifikasi panitia.'
            : 'Bukti transfer berhasil diunggah dan sedang menunggu verifikasi panitia.',
      });
      return;
    }

    // Alur 2 langkah: buat registrasi pending terlebih dahulu lalu unggah bukti bayar
    try {
      const created = await registrationService.registerForEvent({
        eventId: event.id,
        paymentProofFile: file,
      });
      setUserReg(created);
      setEvent(created.event);
      setIsUploadModalOpen(false);
      setFeedback({
        type: 'success',
        message:
          'Bukti transfer berhasil diterima! Kuota kursi Anda telah diamankan sementara menunggu verifikasi panitia.',
      });
    } catch (err) {
      // Tangani partial success: pendaftaran 201 sukses (pending), tetapi upload bukti gagal
      if (err instanceof ProofUploadPartialError) {
        setUserReg(err.registration);
        setEvent(err.registration.event);
        setUploadModalMode('upload');
        setFeedback({
          type: 'error',
          message: err.message,
        });
      }
      throw err;
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 animate-pulse">
        <div className="h-4 w-36 rounded bg-slate-200 mb-6" />
        <div className="aspect-[21/9] w-full rounded-2xl bg-slate-200" />
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <div className="h-8 w-4/5 rounded bg-slate-200" />
            <div className="h-4 w-1/2 rounded bg-slate-200" />
            <div className="h-32 w-full rounded-xl bg-slate-200" />
          </div>
          <div className="lg:col-span-5">
            <div className="h-64 w-full rounded-2xl bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <PageTransition className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8">
          <h1 className="text-lg font-bold text-slate-800">Event Tidak Ditemukan</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Event yang Anda cari tidak tersedia atau belum dipublikasikan.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Katalog</span>
          </Link>
        </div>
      </PageTransition>
    );
  }

  const isEventClosed =
    event.status !== 'open' || new Date(event.event_date).getTime() <= Date.now();
  const isQuotaFull = event.remaining_quota <= 0;

  const isActivelyRegistered =
    userReg !== null &&
    (userReg.payment_status === 'free' ||
      userReg.payment_status === 'pending' ||
      userReg.payment_status === 'verified');

  const isPendingWithoutProof =
    userReg !== null &&
    userReg.payment_status === 'pending' &&
    !userReg.payment_proof_path;

  const isRejected = userReg !== null && userReg.payment_status === 'rejected';
  const canReRegister =
    userReg !== null &&
    (userReg.payment_status === 'cancelled' || userReg.payment_status === 'expired');

  const deadlineInfo = userReg?.payment_deadline
    ? getRemainingDeadlineText(userReg.payment_deadline)
    : null;

  return (
    <PageTransition className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-9 lg:px-8">
      <Link
        to="/"
        className="mb-5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-500 transition-colors hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Kembali ke Katalog Event</span>
      </Link>

      {/* Banner Utama */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="relative aspect-[16/9] sm:aspect-[21/9] w-full bg-slate-100">
          <EventBanner src={event.banner_url} alt={event.title} className="h-full w-full" />
          <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold shadow-sm ${
                event.price === 0
                  ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                  : 'bg-white/95 text-slate-800 border border-slate-200 backdrop-blur'
              }`}
            >
              {event.price === 0 ? 'Event Gratis' : 'Event Berbayar'}
            </span>
            {isEventClosed && (
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100/95 px-3 py-1 text-xs font-medium text-slate-600">
                Pendaftaran Ditutup
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border p-4 text-xs sm:text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-rose-200 bg-rose-50 text-rose-600'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
            ) : (
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
            )}
            <span>{feedback.message}</span>
          </div>
          {(feedback.type === 'success' || isPendingWithoutProof) && (
            <Link
              to="/my-tickets"
              className={`shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white ${
                feedback.type === 'success'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-teal-600 hover:bg-teal-700'
              }`}
            >
              <Ticket className="h-3.5 w-3.5" />
              <span>Buka Tiket Saya</span>
            </Link>
          )}
        </div>
      )}

      {/* Main Content Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Event Information */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-800 leading-snug break-words">
                {event.title}
              </h1>

              {isAuthenticated && (
                <button
                  type="button"
                  disabled={isTogglingBookmark}
                  onClick={() => void handleToggleBookmark()}
                  title={isBookmarked ? 'Hapus dari bookmark' : 'Simpan event ke bookmark'}
                  aria-label={isBookmarked ? 'Hapus bookmark' : 'Simpan bookmark'}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    isBookmarked
                      ? 'border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-teal-600'
                  }`}
                >
                  <Bookmark
                    className={`h-4 w-4 ${isBookmarked ? 'fill-current text-teal-600' : ''}`}
                  />
                  <span className="hidden sm:inline">
                    {isBookmarked ? 'Tersimpan' : 'Bookmark'}
                  </span>
                </button>
              )}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 border-y border-slate-100 py-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                  <Calendar className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Tanggal Pelaksanaan</p>
                  <p className="text-xs sm:text-sm font-semibold text-slate-800">
                    {formatEventDate(event.event_date)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                  <Clock className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Waktu</p>
                  <p className="text-xs sm:text-sm font-semibold text-slate-800">
                    {formatEventTime(event.event_date)} – Selesai
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 sm:col-span-2">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                  <MapPin className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Lokasi / Media</p>
                  <p className="text-xs sm:text-sm font-semibold text-slate-800">
                    {event.location}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5">
              <h2 className="text-sm font-bold text-slate-800 mb-2.5">Deskripsi Lengkap</h2>
              <div className="space-y-3 text-sm text-slate-600 leading-relaxed whitespace-pre-line break-words">
                {event.description}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Quota & Dynamic Registration Action */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex items-baseline justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs text-slate-500">Biaya Pendaftaran</p>
                <p
                  className={`mt-0.5 text-2xl font-bold ${
                    event.price === 0 ? 'text-emerald-600' : 'text-slate-800'
                  }`}
                >
                  {formatRupiah(event.price)}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1 text-xs text-slate-600">
                <Users className="h-3.5 w-3.5 text-slate-400" />
                <span>Kuota {event.quota}</span>
              </div>
            </div>

            {/* Real-time Quota Progress */}
            <QuotaIndicator quota={event.quota} remainingQuota={event.remaining_quota} />

            {/* Info Mekanisme Tiket / Batas Waktu Bayar 24 Jam */}
            {event.price > 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 space-y-1">
                <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-amber-600" />
                  <span>Ketentuan Event Berbayar (24 Jam)</span>
                </p>
                <p className="text-slate-500 leading-relaxed">
                  Siapkan bukti transfer (JPG/PNG/PDF, maks. 2 MB). Batas waktu pembayaran{' '}
                  <strong>24 jam</strong> (
                  <code className="font-mono text-[11px]">payment_deadline</code>) sejak
                  pendaftaran dibuat.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 space-y-1">
                <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <Ticket className="h-3.5 w-3.5 text-teal-600" />
                  <span>E-Ticket QR Code Instan</span>
                </p>
                <p className="text-slate-500 leading-relaxed">
                  Event ini gratis. Kode tiket unik dan QR Code presensi akan langsung aktif sesaat
                  setelah Anda mendaftar.
                </p>
              </div>
            )}

            {/* Status Pendaftaran Pengguna (jika ada) */}
            {userReg && !canReRegister && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500">Status Anda</span>
                  <PaymentStatusBadge status={userReg.payment_status} />
                </div>
                {userReg.payment_status === 'pending' && userReg.payment_deadline && (
                  <p className="text-[11px] text-amber-700">
                    Batas pembayaran:{' '}
                    <strong>{formatDateTime(userReg.payment_deadline)}</strong> (
                    {deadlineInfo?.label})
                  </p>
                )}
              </div>
            )}

            {/* Dynamic Action Button */}
            <div className="space-y-2.5">
              {user?.role === 'admin' ? (
                <Link
                  to="/admin/events"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs sm:text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                >
                  <ShieldCheck className="h-4 w-4 text-teal-600" />
                  <span>Mode Admin • Kelola Event di Dashboard</span>
                </Link>
              ) : isPendingWithoutProof ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleOpenUploadModal('upload')}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Unggah Bukti Pembayaran</span>
                  </button>
                  <Link
                    to="/my-tickets"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <Ticket className="h-3.5 w-3.5 text-teal-600" />
                    <span>Lihat Status di Tiket Saya</span>
                  </Link>
                </>
              ) : isActivelyRegistered ? (
                <>
                  <button
                    type="button"
                    disabled
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-600 cursor-default"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Sudah Terdaftar</span>
                  </button>
                  <Link
                    to="/my-tickets"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <Ticket className="h-3.5 w-3.5 text-teal-600" />
                    <span>Lihat E-Ticket di Tiket Saya</span>
                  </Link>
                </>
              ) : isRejected ? (
                <div className="space-y-2">
                  {!isQuotaFull && !isEventClosed ? (
                    <button
                      type="button"
                      onClick={() => handleOpenUploadModal('reupload')}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700"
                    >
                      <Upload className="h-4 w-4" />
                      <span>Unggah Ulang Bukti Bayar</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex w-full items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600 cursor-not-allowed"
                    >
                      Kuota Penuh
                    </button>
                  )}
                  <Link
                    to="/my-tickets"
                    className="block text-center text-xs font-medium text-teal-600 hover:text-teal-700"
                  >
                    Kelola dari halaman Tiket Saya →
                  </Link>
                </div>
              ) : isEventClosed ? (
                <button
                  type="button"
                  disabled
                  className="inline-flex w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-500 cursor-not-allowed"
                >
                  Pendaftaran Ditutup
                </button>
              ) : isQuotaFull ? (
                <button
                  type="button"
                  disabled
                  className="inline-flex w-full items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600 cursor-not-allowed"
                >
                  Kuota Penuh
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isSubmittingFree}
                  onClick={() => void handleRegisterClick()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    {isSubmittingFree
                      ? 'Memproses Pendaftaran...'
                      : canReRegister
                        ? 'Daftar Sekarang (Daftar Ulang)'
                        : 'Daftar Sekarang'}
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
              <span>Anti-overbooking &amp; proteksi 1 tiket per akun peserta</span>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Action Bar khusus Mobile (< 768px) */}
      <div className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(15,23,42,0.06)] md:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p
              className={`text-base font-bold leading-tight truncate ${
                event.price === 0 ? 'text-emerald-600' : 'text-slate-800'
              }`}
            >
              {formatRupiah(event.price)}
            </p>
            <p
              className={`mt-0.5 text-[11px] font-medium truncate ${
                isQuotaFull ? 'text-rose-600' : 'text-slate-500'
              }`}
            >
              {isEventClosed
                ? 'Pendaftaran ditutup'
                : isQuotaFull
                  ? 'Kuota penuh'
                  : `Tersisa ${event.remaining_quota} dari ${event.quota} kursi`}
            </p>
          </div>

          <div className="shrink-0">
            {user?.role === 'admin' ? (
              <Link
                to="/admin/events"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700"
              >
                <ShieldCheck className="h-4 w-4 text-teal-600" />
                <span>Kelola Event</span>
              </Link>
            ) : isPendingWithoutProof ? (
              <button
                type="button"
                onClick={() => handleOpenUploadModal('upload')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700"
              >
                <Upload className="h-4 w-4" />
                <span>Unggah Bukti</span>
              </button>
            ) : isActivelyRegistered ? (
              <Link
                to="/my-tickets"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700"
              >
                <Ticket className="h-4 w-4" />
                <span>Lihat Tiket</span>
              </Link>
            ) : isRejected ? (
              !isQuotaFull && !isEventClosed ? (
                <button
                  type="button"
                  onClick={() => handleOpenUploadModal('reupload')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700"
                >
                  <Upload className="h-4 w-4" />
                  <span>Unggah Ulang</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-600 cursor-not-allowed"
                >
                  Kuota Penuh
                </button>
              )
            ) : isEventClosed ? (
              <button
                type="button"
                disabled
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-500 cursor-not-allowed"
              >
                Ditutup
              </button>
            ) : isQuotaFull ? (
              <button
                type="button"
                disabled
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-600 cursor-not-allowed"
              >
                Kuota Penuh
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmittingFree}
                onClick={() => void handleRegisterClick()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:opacity-60"
              >
                <span>{isSubmittingFree ? 'Memproses...' : 'Daftar Sekarang'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modal Unggah Bukti Transfer untuk Event Berbayar */}
      <PaymentProofModal
        isOpen={isUploadModalOpen}
        mode={uploadModalMode}
        event={event}
        onClose={() => setIsUploadModalOpen(false)}
        onSubmitProof={handlePaidProofSubmit}
      />
    </PageTransition>
  );
}
