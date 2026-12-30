import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import type { RegistrationWithDetails } from '../types';

interface ConfirmCancelModalProps {
  isOpen: boolean;
  registration: RegistrationWithDetails | null;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmCancelModal({
  isOpen,
  registration,
  isSubmitting,
  onClose,
  onConfirm,
}: ConfirmCancelModalProps) {
  return (
    <AnimatePresence>
      {isOpen && registration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => !isSubmitting && onClose()}
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-[calc(100vw-2rem)] sm:w-full sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-800">Batalkan Pendaftaran?</h2>
                  <p className="text-xs text-slate-500">Tindakan ini akan mengembalikan kuota kursi</p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 space-y-1">
              <p className="font-semibold text-slate-800">{registration.event.title}</p>
              <p className="text-slate-500">
                Kode Tiket:{' '}
                <span className="font-mono font-medium text-slate-700">
                  {registration.ticket_code ?? 'Belum diterbitkan'}
                </span>
              </p>
            </div>

            <p className="mt-3.5 text-xs sm:text-sm text-slate-500 leading-relaxed">
              Status tiket Anda akan berubah menjadi{' '}
              <span className="font-semibold text-slate-700">Dibatalkan (cancelled)</span>, QR Code
              dinonaktifkan, dan 1 kursi kuota akan otomatis dikembalikan ke event.
            </p>

            <div className="mt-5 flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="min-h-[44px] w-full sm:w-auto rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onConfirm}
                className="min-h-[44px] w-full sm:w-auto rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-700 disabled:opacity-60"
              >
                {isSubmitting ? 'Membatalkan...' : 'Ya, Batalkan Pendaftaran'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
