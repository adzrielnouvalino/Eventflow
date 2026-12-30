import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  UploadCloud,
  FileText,
  Clock,
  AlertCircle,
  Check,
  Copy,
  ShieldCheck,
} from 'lucide-react';
import type { EventWithQuota } from '../types';
import { validatePaymentProofFile } from '../services';
import { formatDateTime, formatFileSize, formatRupiah } from '../utils/format';

interface PaymentProofModalProps {
  isOpen: boolean;
  mode?: 'register' | 'upload' | 'reupload';
  event: EventWithQuota | null;
  onClose: () => void;
  onSubmitProof: (file: File) => Promise<void>;
}

export function PaymentProofModal({
  isOpen,
  mode = 'register',
  event,
  onClose,
  onSubmitProof,
}: PaymentProofModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setSelectedFile(null);
      setError(null);
      setIsSubmitting(false);
      setCopiedAccount(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (selectedFile && selectedFile.type.startsWith('image/')) {
      const objectUrl = URL.createObjectURL(selectedFile);
      setPreviewUrl(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    }
    setPreviewUrl(null);
    return undefined;
  }, [selectedFile]);

  const handleFileSelection = (file: File | null | undefined) => {
    if (!file) return;
    setError(null);
    try {
      validatePaymentProofFile(file);
      setSelectedFile(file);
    } catch (err) {
      setSelectedFile(null);
      setError(err instanceof Error ? err.message : 'File tidak valid.');
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFileSelection(file);
  };

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText('1370088992027');
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      // Abaikan jika clipboard tidak tersedia
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Silakan pilih file bukti transfer (JPG, PNG, atau PDF maks. 2 MB).');
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      await onSubmitProof(selectedFile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah bukti pembayaran.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const projectedDeadline = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  return (
    <AnimatePresence>
      {isOpen && event && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => !isSubmitting && onClose()}
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
          />

          {/* Modal Box */}
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="relative z-10 w-[calc(100vw-2rem)] sm:w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  {mode === 'reupload'
                    ? 'Unggah Ulang Bukti Pembayaran'
                    : mode === 'upload'
                      ? 'Unggah Bukti Pembayaran'
                      : 'Pembayaran & Unggah Bukti Transfer'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">{event.title}</p>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                aria-label="Tutup modal"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {/* Info Nominal & Rekening */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Total Pembayaran</span>
                  <span className="text-base font-bold text-teal-600">
                    {formatRupiah(event.price)}
                  </span>
                </div>
                <div className="border-t border-slate-200 pt-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      Bank Mandiri • 137-00-8899202-7
                    </p>
                    <p className="text-[11px] text-slate-500">
                      a.n. Panitia Resmi EventFlow Indonesia
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyAccount}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-slate-300 hover:text-slate-800"
                  >
                    {copiedAccount ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span className="text-emerald-600">Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Salin</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Info Batas Waktu Bayar 24 Jam (payment_deadline) */}
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-700">
                <Clock className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                <div className="space-y-0.5">
                  <p className="font-semibold text-amber-700">
                    Batas Waktu Pembayaran 24 Jam (payment_deadline)
                  </p>
                  <p className="text-amber-700/90 leading-relaxed">
                    Kuota kursi Anda diamankan selama <strong>24 jam</strong> hingga{' '}
                    <span className="font-semibold">{formatDateTime(projectedDeadline)}</span>. E-Ticket
                    QR Code otomatis aktif setelah panitia memverifikasi bukti transfer.
                  </p>
                </div>
              </div>

              {/* Error Validasi */}
              {error && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-600">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Area Upload File */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  File Bukti Transfer <span className="text-rose-600">*</span>
                </label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                  onChange={(e) => handleFileSelection(e.target.files?.[0])}
                  className="hidden"
                />

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                    isDragging
                      ? 'border-teal-600 bg-teal-50/50'
                      : selectedFile
                        ? 'border-emerald-300 bg-emerald-50/30'
                        : 'border-slate-200 bg-slate-50 hover:border-teal-600/50 hover:bg-white'
                  }`}
                >
                  {selectedFile ? (
                    <div className="space-y-2.5">
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt="Preview bukti transfer"
                          className="mx-auto max-h-36 rounded-lg border border-slate-200 object-contain bg-white"
                        />
                      ) : (
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white border border-slate-200 text-teal-600">
                          <FileText className="h-6 w-6" />
                        </div>
                      )}
                      <div>
                        <p className="text-xs font-semibold text-slate-800 truncate px-2">
                          {selectedFile.name}
                        </p>
                        <p className="text-[11px] text-emerald-600 font-medium mt-0.5">
                          {formatFileSize(selectedFile.size)} • Siap diunggah (Ganti file)
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-teal-600">
                        <UploadCloud className="h-5 w-5" />
                      </div>
                      <p className="text-xs sm:text-sm font-medium text-slate-700">
                        Klik untuk memilih file atau tarik ke sini
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Format didukung: <strong>JPG, PNG, atau PDF</strong> (Maks. <strong>2 MB</strong>)
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <ShieldCheck className="h-4 w-4 shrink-0 text-teal-600" />
                <span>
                  File bukti bayar disimpan privat dan hanya dapat diakses oleh panitia verifikasi.
                </span>
              </div>

              {/* Tombol Aksi */}
              <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="min-h-[44px] w-full sm:w-auto rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-[44px] w-full sm:w-auto rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting
                    ? 'Mengunggah...'
                    : mode === 'reupload'
                      ? 'Kirim Ulang Bukti Bayar'
                      : mode === 'upload'
                        ? 'Unggah Bukti Pembayaran'
                        : 'Konfirmasi & Unggah Bukti'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
