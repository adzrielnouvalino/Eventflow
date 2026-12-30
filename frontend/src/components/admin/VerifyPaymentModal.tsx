import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  ShieldCheck,
  Maximize2,
  Minimize2,
  ExternalLink,
} from 'lucide-react';
import type { AdminRegistrationItem } from '../../types';
import { registrationService } from '../../services';
import { PaymentStatusBadge } from '../StatusBadge';
import {
  formatDateTime,
  formatFileSize,
  formatRupiah,
  getRemainingDeadlineText,
} from '../../utils/format';

interface VerifyPaymentModalProps {
  isOpen: boolean;
  item: AdminRegistrationItem | null;
  onClose: () => void;
  onApprove: (registrationId: number) => Promise<void>;
  onReject: (registrationId: number, reason: string) => Promise<void>;
}

const QUICK_REJECTION_REASONS = [
  'Nominal transfer tidak sesuai tagihan',
  'Bukti transfer buram atau tidak terbaca',
  'Dana belum tercatat di mutasi rekening',
];

export function VerifyPaymentModal({
  isOpen,
  item,
  onClose,
  onApprove,
  onReject,
}: VerifyPaymentModalProps) {
  const [checkAmount, setCheckAmount] = useState(false);
  const [checkDeadline, setCheckDeadline] = useState(false);
  const [checkMutation, setCheckMutation] = useState(false);

  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [enlargePreview, setEnlargePreview] = useState(false);

  const [proofObjectUrl, setProofObjectUrl] = useState<string | null>(null);
  const [proofMimeType, setProofMimeType] = useState<string>('');
  const [proofSize, setProofSize] = useState<number>(0);
  const [isLoadingProof, setIsLoadingProof] = useState(false);
  const [proofError, setProofError] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCheckAmount(false);
    setCheckDeadline(false);
    setCheckMutation(false);
    setShowRejectBox(false);
    setRejectionReason('');
    setEnlargePreview(false);
    setError(null);
    setIsSubmitting(false);
  }, [isOpen, item?.id]);

  // Ambil file bukti bayar non-publik melalui endpoint terproteksi (Blob + revokeObjectURL)
  useEffect(() => {
    if (!isOpen || !item || !item.payment_proof_path) {
      setProofObjectUrl(null);
      setProofMimeType('');
      setProofSize(0);
      setProofError(null);
      setIsLoadingProof(false);
      return undefined;
    }

    const controller = new AbortController();
    let createdObjectUrl: string | null = null;
    let active = true;

    const loadPrivateProof = async () => {
      setIsLoadingProof(true);
      setProofError(null);
      setProofObjectUrl(null);
      try {
        const { blob, contentType } = await registrationService.fetchPaymentProofBlob(
          item.id,
          controller.signal
        );
        if (!active) return;
        createdObjectUrl = URL.createObjectURL(blob);
        setProofObjectUrl(createdObjectUrl);
        setProofMimeType(contentType);
        setProofSize(blob.size);
      } catch (err) {
        if (!active || controller.signal.aborted) return;
        setProofError(
          err instanceof Error ? err.message : 'Gagal memuat pratinjau file bukti pembayaran.'
        );
      } finally {
        if (active) {
          setIsLoadingProof(false);
        }
      }
    };

    void loadPrivateProof();

    return () => {
      active = false;
      controller.abort();
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [isOpen, item?.id, item?.payment_proof_path]);

  if (!item) return null;

  const isPending = item.payment_status === 'pending';
  const hasProof = Boolean(item.payment_proof_path);
  const allChecksPassed = checkAmount && checkDeadline && checkMutation;
  const deadlineStatus = getRemainingDeadlineText(item.payment_deadline);

  const isPdfProof =
    proofMimeType.includes('application/pdf') ||
    (item.payment_proof_path?.toLowerCase().endsWith('.pdf') ?? false);

  const fileBasename = item.payment_proof_path
    ? item.payment_proof_path.split('/').pop() || item.payment_proof_path
    : 'Tidak ada file';

  const handleApproveClick = async () => {
    if (!hasProof) {
      setError('Peserta belum mengunggah file bukti transfer.');
      return;
    }
    if (!allChecksPassed) {
      setError('Harap centang seluruh checklist pencocokan mutasi sebelum menekan Approve.');
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      await onApprove(item.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memverifikasi pembayaran.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRejectConfirm = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      await onReject(item.id, rejectionReason);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menolak pembayaran.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => !isSubmitting && onClose()}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="relative z-10 w-[calc(100vw-2rem)] sm:w-full sm:max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-800">
                    {isPending ? 'Verifikasi Bukti Transfer' : 'Detail Bukti & Audit Pembayaran'}
                  </h2>
                  <PaymentStatusBadge status={item.payment_status} />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {item.user.name} ({item.user.email}) • {item.user.institution}
                </p>
              </div>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                aria-label="Tutup modal verifikasi"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-5">
              {error && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-600">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Ringkasan Info Pendaftaran */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 text-xs">
                <div>
                  <p className="text-slate-500">Kode Tiket (ticket_code)</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-slate-800">
                    {item.ticket_code ?? 'Belum diterbitkan (menunggu Approve)'}
                  </p>
                </div>

                <div>
                  <p className="text-slate-500">Nominal Harga Event</p>
                  <p className="mt-0.5 text-sm font-bold text-teal-600">
                    {formatRupiah(item.event.price)}
                  </p>
                </div>

                <div>
                  <p className="text-slate-500">Waktu Daftar (created_at)</p>
                  <p className="mt-0.5 font-semibold text-slate-800">
                    {formatDateTime(item.created_at)}
                  </p>
                </div>

                <div>
                  <p className="text-slate-500">Batas Waktu 24 Jam (payment_deadline)</p>
                  <p className="mt-0.5 font-semibold text-slate-800">
                    {item.payment_deadline ? formatDateTime(item.payment_deadline) : '-'}
                  </p>
                  {item.payment_deadline && (
                    <p
                      className={`mt-0.5 text-[11px] font-medium ${
                        deadlineStatus.expired ? 'text-rose-600' : 'text-amber-600'
                      }`}
                    >
                      {deadlineStatus.label}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2 border-t border-slate-200 pt-2.5">
                  <p className="text-slate-500">Event Tujuan</p>
                  <p className="mt-0.5 font-semibold text-slate-800">{item.event.title}</p>
                </div>
              </div>

              {/* Preview File Bukti Transfer Non-Publik */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-800">Preview Bukti Transfer Privat</p>
                  <div className="flex items-center gap-3">
                    {proofObjectUrl && (
                      <a
                        href={proofObjectUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 hover:text-teal-700"
                      >
                        <span>Buka Tab Baru</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {proofObjectUrl && !isPdfProof && (
                      <button
                        type="button"
                        onClick={() => setEnlargePreview((prev) => !prev)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 hover:text-teal-700"
                      >
                        {enlargePreview ? (
                          <>
                            <Minimize2 className="h-3.5 w-3.5" />
                            <span>Perkecil</span>
                          </>
                        ) : (
                          <>
                            <Maximize2 className="h-3.5 w-3.5" />
                            <span>Perbesar Gambar</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100/80 p-4">
                  {!hasProof ? (
                    <div className="py-8 text-center text-xs text-slate-500">
                      Peserta belum mengunggah file bukti pembayaran untuk pendaftaran ini.
                    </div>
                  ) : isLoadingProof ? (
                    <div className="py-10 text-center text-xs text-slate-500">
                      <div className="mx-auto mb-2 h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-teal-600" />
                      <span>Memuat file bukti pembayaran terproteksi...</span>
                    </div>
                  ) : proofError ? (
                    <div className="flex items-center justify-center gap-2 py-8 text-xs text-rose-600">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{proofError}</span>
                    </div>
                  ) : proofObjectUrl ? (
                    isPdfProof ? (
                      <div className="space-y-3">
                        <iframe
                          title="Preview PDF Bukti Transfer"
                          src={proofObjectUrl}
                          className="h-72 w-full rounded-lg border border-slate-200 bg-white"
                        />
                        <div className="flex items-center justify-between text-xs text-slate-600">
                          <span className="font-mono text-[11px] truncate">{fileBasename}</span>
                          <span>{formatFileSize(proofSize)} • PDF</span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2.5 text-center">
                        <img
                          src={proofObjectUrl}
                          alt={`Bukti transfer ${item.user.name}`}
                          className={`mx-auto rounded-lg border border-slate-200 bg-white object-contain transition-all ${
                            enlargePreview ? 'max-h-[460px]' : 'max-h-64'
                          }`}
                        />
                        <p className="font-mono text-[11px] text-slate-500">
                          {fileBasename} ({formatFileSize(proofSize)})
                        </p>
                      </div>
                    )
                  ) : null}
                </div>
              </div>

              {/* Riwayat Verifikasi jika sudah diproses sebelumnya */}
              {!isPending && (item.verified_at || item.rejection_reason) && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
                  <p className="font-semibold text-slate-800">Catatan Audit Verifikasi</p>
                  {item.verified_at && (
                    <p className="text-slate-500">
                      Diproses oleh{' '}
                      <strong className="text-slate-700">
                        {item.verifier_name ?? `Admin #${item.verified_by}`}
                      </strong>{' '}
                      pada {formatDateTime(item.verified_at)}
                    </p>
                  )}
                  {item.rejection_reason && (
                    <p className="text-rose-600 font-medium">
                      Alasan penolakan: &ldquo;{item.rejection_reason}&rdquo;
                    </p>
                  )}
                </div>
              )}

              {/* Checklist Pencocokan Mutasi Sederhana (Khusus Pending) */}
              {isPending && hasProof && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-teal-600 shrink-0" />
                    <h3 className="text-xs sm:text-sm font-bold text-slate-800">
                      Checklist Pencocokan Mutasi Rekening
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500">
                    Centang ketiga poin verifikasi di bawah ini untuk mengaktifkan tombol{' '}
                    <strong>Approve</strong>:
                  </p>

                  <div className="space-y-2.5 pt-1">
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 text-xs transition-colors hover:border-teal-600/40">
                      <input
                        type="checkbox"
                        checked={checkAmount}
                        onChange={(e) => setCheckAmount(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                      />
                      <span className="text-slate-700">
                        Nominal pada bukti transfer sesuai dengan harga event (
                        <strong>{formatRupiah(item.event.price)}</strong>).
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 text-xs transition-colors hover:border-teal-600/40">
                      <input
                        type="checkbox"
                        checked={checkDeadline}
                        onChange={(e) => setCheckDeadline(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                      />
                      <span className="text-slate-700">
                        Tanggal &amp; jam transaksi berada dalam batas waktu bayar 24 jam (
                        <code className="font-mono text-[11px]">payment_deadline</code>).
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 text-xs transition-colors hover:border-teal-600/40">
                      <input
                        type="checkbox"
                        checked={checkMutation}
                        onChange={(e) => setCheckMutation(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                      />
                      <span className="text-slate-700">
                        Dana telah tercatat masuk pada mutasi rekening resmi panitia.
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {/* Panel Input Alasan Penolakan (Saat Klik Reject) */}
              {isPending && showRejectBox && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-rose-700">
                      Tolak Bukti Pembayaran &amp; Kembalikan Kuota
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowRejectBox(false)}
                      className="text-xs font-medium text-slate-500 hover:text-slate-700"
                    >
                      Batal tolak
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_REJECTION_REASONS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setRejectionReason(preset)}
                        className="rounded-full border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-rose-700 mb-1">
                      Alasan singkat penolakan (opsional):
                    </label>
                    <input
                      type="text"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="Contoh: Bukti gambar terpotong / nominal kurang..."
                      className="min-h-[44px] w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-base md:text-xs text-slate-800 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleRejectConfirm()}
                      className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-700 disabled:opacity-60"
                    >
                      <XCircle className="h-4 w-4" />
                      <span>
                        {isSubmitting ? 'Memproses...' : 'Konfirmasi Reject & Kembalikan Kuota'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Footer Buttons */}
              <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="min-h-[44px] w-full sm:w-auto rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Tutup
                </button>

                {isPending && !showRejectBox && (
                  <div className="flex w-full sm:w-auto flex-col sm:flex-row items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setShowRejectBox(true)}
                      className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-100 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      <span>Reject</span>
                    </button>

                    <button
                      type="button"
                      disabled={!hasProof || !allChecksPassed || isSubmitting}
                      onClick={() => void handleApproveClick()}
                      title={
                        !hasProof
                          ? 'Peserta belum mengunggah bukti pembayaran'
                          : !allChecksPassed
                            ? 'Centang seluruh checklist mutasi terlebih dahulu'
                            : 'Setujui pembayaran'
                      }
                      className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{isSubmitting ? 'Memverifikasi...' : 'Approve Pembayaran'}</span>
                    </button>
                  </div>
                )}

                {!isPending && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <Clock className="h-3.5 w-3.5" />
                    <span>Status tiket saat ini: {item.payment_status}</span>
                  </span>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
