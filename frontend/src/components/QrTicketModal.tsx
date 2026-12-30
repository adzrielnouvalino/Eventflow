import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  X,
  Calendar,
  MapPin,
  Copy,
  Check,
  Maximize2,
  Minimize2,
  User as UserIcon,
  CheckCircle2,
} from 'lucide-react';
import type { RegistrationWithDetails, User } from '../types';
import { PaymentStatusBadge } from './StatusBadge';
import { formatEventDate, formatEventTime } from '../utils/format';

interface QrTicketModalProps {
  isOpen: boolean;
  registration: RegistrationWithDetails | null;
  user: User | null;
  onClose: () => void;
}

export function QrTicketModal({
  isOpen,
  registration,
  user,
  onClose,
}: QrTicketModalProps) {
  const [copied, setCopied] = useState(false);
  const [isEnlarged, setIsEnlarged] = useState(false);

  const ticketCode = registration?.ticket_code ?? null;
  const isQrAllowed =
    registration !== null &&
    Boolean(ticketCode) &&
    (registration.payment_status === 'free' || registration.payment_status === 'verified');

  const handleCopyCode = async () => {
    if (!ticketCode) return;
    try {
      await navigator.clipboard.writeText(ticketCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Abaikan jika clipboard diblokir browser
    }
  };

  return (
    <AnimatePresence>
      {isOpen && registration && ticketCode && isQrAllowed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
          />

          {/* E-Ticket Card */}
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="relative z-10 w-[calc(100vw-2rem)] sm:w-full sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl"
          >
            {/* Top Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-600">
                  E-Ticket Resmi EventFlow
                </p>
                <h2 className="text-base font-bold text-slate-800">QR Code Presensi</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup E-Ticket"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* QR Area */}
            <div className="px-5 pt-6 pb-5 text-center bg-slate-50/70 border-b border-dashed border-slate-200">
              <div className="mb-3 flex items-center justify-center gap-2">
                <PaymentStatusBadge status={registration.payment_status} />
                {registration.attendance && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-600">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Sudah Check-in</span>
                  </span>
                )}
              </div>

              <motion.div
                layout
                transition={{ duration: 0.2 }}
                className="mx-auto inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm"
              >
                <QRCodeSVG
                  value={ticketCode}
                  size={isEnlarged ? 256 : 216}
                  level="H"
                  bgColor="#FFFFFF"
                  fgColor="#0F172A"
                  marginSize={2}
                />
              </motion.div>

              <div className="mt-3 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setIsEnlarged((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-800"
                >
                  {isEnlarged ? (
                    <>
                      <Minimize2 className="h-3.5 w-3.5" />
                      <span>Ukuran Standar</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span>Perbesar QR Code</span>
                    </>
                  )}
                </button>
              </div>

              {/* Ticket Code */}
              <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2">
                <span className="font-mono text-sm font-semibold tracking-wider text-slate-800">
                  {ticketCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  title="Salin kode tiket"
                  className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-teal-600"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              <p className="mt-2.5 text-[11px] text-slate-500">
                Tunjukkan QR Code ini kepada panitia di meja registrasi untuk dipindai (&lt; 3 detik).
              </p>
            </div>

            {/* Event & Participant Summary */}
            <div className="p-5 space-y-3.5 text-xs">
              <div>
                <p className="text-[11px] text-slate-500">Nama Event</p>
                <p className="mt-0.5 text-sm font-bold text-slate-800 leading-snug">
                  {registration.event.title}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 pt-1">
                <div className="flex items-start gap-2 text-slate-600">
                  <Calendar className="h-4 w-4 shrink-0 text-teal-600 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-800">
                      {formatEventDate(registration.event.event_date)}
                    </p>
                    <p className="text-slate-500">
                      {formatEventTime(registration.event.event_date)}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2 text-slate-600">
                  <MapPin className="h-4 w-4 shrink-0 text-teal-600 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-800">Lokasi</p>
                    <p className="text-slate-500 line-clamp-2">{registration.event.location}</p>
                  </div>
                </div>
              </div>

              {user && (
                <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-600/10 text-teal-600">
                    <UserIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 truncate">{user.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {user.institution} • {user.email}
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="mt-2 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                Tutup Tiket
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
