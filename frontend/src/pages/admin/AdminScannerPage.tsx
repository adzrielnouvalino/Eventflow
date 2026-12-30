import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Html5Qrcode, type CameraDevice } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  QrCode,
  Keyboard,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  ImageUp,
  ArrowRight,
  UserCheck,
} from 'lucide-react';
import type {
  AdminRegistrationItem,
  AttendanceHistoryItem,
  QrCheckInResult,
} from '../../types';
import { adminService } from '../../services';
import { useAuth } from '../../context/AuthContext';
import { notifyAdminDataChanged } from '../../components/AdminLayout';
import { PageTransition } from '../../components/PageTransition';
import { PaymentStatusBadge } from '../../components/StatusBadge';
import { formatDateTime } from '../../utils/format';

const QR_READER_ELEMENT_ID = 'qr-reader';
const QR_FILE_SCANNER_ELEMENT_ID = 'qr-file-reader-hidden';

const VIRTUAL_CAMERA_PATTERN =
  /virtual|obs|broadcast|snap\s*camera|manycam|droidcam|ndi|iriun/i;
const BACK_CAMERA_PATTERN = /back|rear|environment/i;

function pickPreferredCameraId(devices: CameraDevice[]): string {
  if (devices.length === 0) return '';

  const physicalCameras = devices.filter((cam) => !VIRTUAL_CAMERA_PATTERN.test(cam.label));
  const candidates = physicalCameras.length > 0 ? physicalCameras : devices;

  const rearCamera = candidates.find((cam) => BACK_CAMERA_PATTERN.test(cam.label));
  if (rearCamera) {
    return rearCamera.id;
  }

  return candidates[0].id;
}

export function AdminScannerPage() {
  const { user: adminUser } = useAuth();

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileScanInputRef = useRef<HTMLInputElement | null>(null);
  const isMountedRef = useRef(true);
  const isStartingRef = useRef(false);
  const isProcessingRef = useRef(false);
  const lastCameraCodeRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });

  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [manualCode, setManualCode] = useState('');
  const [isSubmittingManual, setIsSubmittingManual] = useState(false);

  const [scanResult, setScanResult] = useState<QrCheckInResult | null>(null);
  const [history, setHistory] = useState<AttendanceHistoryItem[]>([]);
  const [sampleRegs, setSampleRegs] = useState<{
    validUnchecked?: AdminRegistrationItem;
    alreadyChecked?: AdminRegistrationItem;
    unverified?: AdminRegistrationItem;
  }>({});
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);

  const loadHistoryAndSamples = useCallback(async () => {
    try {
      const [recentAttendances, allRegs] = await Promise.all([
        adminService.getRecentAttendances(10),
        adminService.getAdminRegistrations(),
      ]);
      if (!isMountedRef.current) return;
      setHistory(recentAttendances);

      const validUnchecked = allRegs.find(
        (r) =>
          Boolean(r.ticket_code) &&
          (r.payment_status === 'free' || r.payment_status === 'verified') &&
          r.attendance === null
      );
      const alreadyChecked = allRegs.find(
        (r) => Boolean(r.ticket_code) && r.attendance !== null
      );
      const unverified =
        allRegs.find((r) => Boolean(r.ticket_code) && r.payment_status === 'pending') ??
        allRegs.find(
          (r) =>
            Boolean(r.ticket_code) &&
            (r.payment_status === 'rejected' ||
              r.payment_status === 'cancelled' ||
              r.payment_status === 'expired')
        );

      setSampleRegs({ validUnchecked, alreadyChecked, unverified });
    } finally {
      if (isMountedRef.current) {
        setIsLoadingHistory(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    void loadHistoryAndSamples();

    // Pre-fetch daftar kamera yang tersedia (tanpa memaksa error bila izin belum diberikan)
    const preloadCameras = async () => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.enumerateDevices !== 'function'
      ) {
        return;
      }
      try {
        const detected = await Html5Qrcode.getCameras();
        if (!isMountedRef.current || detected.length === 0) return;
        setCameras(detected);
        setSelectedCameraId((prev) => prev || pickPreferredCameraId(detected));
      } catch {
        // Izin kamera akan diminta secara eksplisit saat tombol Aktifkan Kamera ditekan
      }
    };
    void preloadCameras();

    return () => {
      isMountedRef.current = false;
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        if (instance.isScanning) {
          instance
            .stop()
            .catch(() => {})
            .finally(() => {
              try {
                instance.clear();
              } catch {
                // Abaikan error cleanup DOM
              }
            });
        } else {
          try {
            instance.clear();
          } catch {
            // Abaikan
          }
        }
      }
    };
  }, [loadHistoryAndSamples]);

  const executeCheckIn = useCallback(
    async (ticketCode: string) => {
      if (!adminUser) return;
      const trimmed = ticketCode.trim();
      if (!trimmed) return;

      isProcessingRef.current = true;
      try {
        const result = await adminService.scanTicketCheckIn(trimmed);
        if (!isMountedRef.current) return;
        setScanResult(result);
        if (result.outcome === 'success') {
          notifyAdminDataChanged();
        }
        await loadHistoryAndSamples();
      } catch (err) {
        if (!isMountedRef.current) return;
        setScanResult({
          outcome: 'invalid',
          ticket_code: trimmed.toUpperCase(),
          message: err instanceof Error ? err.message : 'Gagal memproses kode tiket.',
        });
      } finally {
        isProcessingRef.current = false;
      }
    },
    [adminUser, loadHistoryAndSamples]
  );

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (!instance) {
      if (isMountedRef.current) {
        setIsCameraActive(false);
      }
      return;
    }
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
    } catch {
      // Abaikan jika stream sudah berhenti
    }
    try {
      instance.clear();
    } catch {
      // Abaikan error clear DOM
    }
    if (isMountedRef.current) {
      setIsCameraActive(false);
    }
  }, []);

  const startCamera = useCallback(
    async (overrideCameraId?: string) => {
      // Cegah pemanggilan ganda (mis. klik beruntun atau React StrictMode)
      if (isStartingRef.current) return;
      isStartingRef.current = true;

      setCameraError(null);
      setIsStartingCamera(true);

      try {
        await stopCamera();

        if (
          typeof navigator === 'undefined' ||
          !navigator.mediaDevices ||
          typeof navigator.mediaDevices.getUserMedia !== 'function'
        ) {
          throw new Error(
            'Perangkat atau browser ini tidak mendukung akses kamera langsung (MediaDevices).'
          );
        }

        // Ambil daftar perangkat kamera nyata agar tidak nyangkut di virtual camera
        let availableCameras = cameras;
        if (availableCameras.length === 0 || availableCameras.every((c) => !c.label)) {
          try {
            availableCameras = await Html5Qrcode.getCameras();
            if (isMountedRef.current && availableCameras.length > 0) {
              setCameras(availableCameras);
            }
          } catch (camErr) {
            throw camErr;
          }
        }

        let targetCameraId = overrideCameraId || selectedCameraId;
        if (
          !targetCameraId ||
          (availableCameras.length > 0 && !availableCameras.some((c) => c.id === targetCameraId))
        ) {
          targetCameraId = pickPreferredCameraId(availableCameras);
        }

        if (isMountedRef.current && targetCameraId) {
          setSelectedCameraId(targetCameraId);
        }

        if (!isMountedRef.current) return;

        const qrInstance = new Html5Qrcode(QR_READER_ELEMENT_ID, false);
        scannerRef.current = qrInstance;

        const cameraConfig: string | MediaTrackConstraints =
          targetCameraId || { facingMode: 'environment' };

        await qrInstance.start(
          cameraConfig,
          {
            fps: 10,
            qrbox: { width: 240, height: 240 },
          },
          (decodedText) => {
            const now = Date.now();
            const normalized = decodedText.trim().toUpperCase();
            // Cegah pemindaian berulang dalam 2,5 detik untuk frame QR yang sama
            if (
              isProcessingRef.current ||
              (lastCameraCodeRef.current.code === normalized &&
                now - lastCameraCodeRef.current.time < 2500)
            ) {
              return;
            }
            lastCameraCodeRef.current = { code: normalized, time: now };
            void executeCheckIn(normalized);
          },
          () => {
            // Abaikan frame tanpa QR
          }
        );

        // Jika komponen sudah unmount selama proses start (StrictMode), bersihkan stream
        if (!isMountedRef.current) {
          if (qrInstance.isScanning) {
            await qrInstance.stop().catch(() => {});
          }
          try {
            qrInstance.clear();
          } catch {
            // Abaikan
          }
          scannerRef.current = null;
          return;
        }

        setIsCameraActive(true);

        // Segarkan label kamera setelah izin diberikan agar nama perangkat tampil lengkap di dropdown
        try {
          const refreshed = await Html5Qrcode.getCameras();
          if (isMountedRef.current && refreshed.length > 0) {
            setCameras(refreshed);
            if (!targetCameraId) {
              setSelectedCameraId(pickPreferredCameraId(refreshed));
            }
          }
        } catch {
          // Abaikan kegagalan refresh daftar label
        }
      } catch (err) {
        await stopCamera();
        if (!isMountedRef.current) return;
        const rawMsg = err instanceof Error ? err.message : String(err);
        if (
          rawMsg.toLowerCase().includes('permission') ||
          rawMsg.toLowerCase().includes('notallowed') ||
          rawMsg.toLowerCase().includes('denied')
        ) {
          setCameraError(
            'Izin akses kamera ditolak oleh browser. Berikan izin kamera pada pengaturan alamat situs, atau gunakan fitur Input Manual kode tiket di samping.'
          );
        } else if (
          rawMsg.toLowerCase().includes('notfound') ||
          rawMsg.toLowerCase().includes('device')
        ) {
          setCameraError(
            'Perangkat kamera tidak ditemukan. Anda tetap dapat melakukan presensi penuh melalui kolom Input Manual kode tiket atau pindai file gambar QR.'
          );
        } else {
          setCameraError(
            'Kamera tidak dapat diaktifkan pada perangkat ini. Jika perangkat memiliki beberapa kamera, coba pilih kamera lain pada dropdown atau gunakan Input Manual.'
          );
        }
      } finally {
        isStartingRef.current = false;
        if (isMountedRef.current) {
          setIsStartingCamera(false);
        }
      }
    },
    [cameras, selectedCameraId, stopCamera, executeCheckIn]
  );

  const handleCameraChange = (nextCameraId: string) => {
    setSelectedCameraId(nextCameraId);
    if (isCameraActive && !isStartingRef.current) {
      void startCamera(nextCameraId);
    }
  };

  const handleScanImageFile = async (file: File | undefined) => {
    if (!file) return;
    setCameraError(null);
    let tempScanner: Html5Qrcode | null = null;
    try {
      if (isCameraActive) {
        await stopCamera();
      }
      tempScanner = new Html5Qrcode(QR_FILE_SCANNER_ELEMENT_ID, false);
      const decoded = await tempScanner.scanFile(file, false);
      setManualCode(decoded.trim().toUpperCase());
      await executeCheckIn(decoded);
    } catch {
      setCameraError(
        'QR Code tidak berhasil terbaca dari gambar tersebut. Pastikan gambar tajam atau masukkan kode tiket secara manual.'
      );
    } finally {
      if (tempScanner) {
        try {
          tempScanner.clear();
        } catch {
          // Abaikan
        }
      }
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    setIsSubmittingManual(true);
    try {
      await executeCheckIn(manualCode);
    } finally {
      setIsSubmittingManual(false);
    }
  };

  const handleQuickTestCode = async (code: string) => {
    setManualCode(code);
    setIsSubmittingManual(true);
    try {
      await executeCheckIn(code);
    } finally {
      setIsSubmittingManual(false);
    }
  };

  return (
    <PageTransition className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">
          QR Check-in Presensi
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Pindai E-Ticket QR Code peserta dengan kamera (&lt; 3 detik) atau masukkan{' '}
          <code className="font-mono text-xs text-slate-700">ticket_code</code> secara manual.
        </p>
      </div>

      {/* Notifikasi Hasil Scan (Hijau / Kuning / Merah) */}
      <AnimatePresence mode="wait">
        {scanResult && (
          <motion.div
            key={`${scanResult.ticket_code}-${scanResult.outcome}-${
              scanResult.attendance?.id ?? scanResult.previousAttendance?.id ?? 'inv'
            }`}
            initial={{ opacity: 0, y: -8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className={`rounded-2xl border p-5 shadow-sm ${
              scanResult.outcome === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : scanResult.outcome === 'duplicate'
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                  scanResult.outcome === 'success'
                    ? 'bg-emerald-100 text-emerald-600'
                    : scanResult.outcome === 'duplicate'
                      ? 'bg-amber-100 text-amber-600'
                      : 'bg-rose-100 text-rose-600'
                }`}
              >
                {scanResult.outcome === 'success' ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : scanResult.outcome === 'duplicate' ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : (
                  <XCircle className="h-5 w-5" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2
                    className={`text-sm sm:text-base font-bold ${
                      scanResult.outcome === 'success'
                        ? 'text-emerald-700'
                        : scanResult.outcome === 'duplicate'
                          ? 'text-amber-700'
                          : 'text-rose-700'
                    }`}
                  >
                    {scanResult.outcome === 'success'
                      ? 'Check-in Berhasil • Kehadiran Tercatat'
                      : scanResult.outcome === 'duplicate'
                        ? 'Sudah Pernah Check-in • Duplikasi Ditolak'
                        : 'Check-in Ditolak • Tiket Tidak Berlaku'}
                  </h2>
                  <span className="rounded-lg bg-white/80 px-2.5 py-1 font-mono text-xs font-bold text-slate-800 border border-black/5">
                    {scanResult.ticket_code}
                  </span>
                </div>

                <p className="text-xs sm:text-sm leading-relaxed">{scanResult.message}</p>

                {scanResult.registration && (
                  <div className="mt-2 grid grid-cols-1 gap-2 rounded-xl bg-white/85 p-3.5 text-xs text-slate-700 sm:grid-cols-2 border border-black/5">
                    <div>
                      <p className="text-[11px] text-slate-500">Nama Peserta</p>
                      <p className="font-bold text-slate-800">
                        {scanResult.registration.user.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {scanResult.registration.user.institution}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Judul Event</p>
                      <p className="font-bold text-slate-800 line-clamp-2">
                        {scanResult.registration.event.title}
                      </p>
                    </div>

                    {scanResult.outcome === 'success' && scanResult.attendance && (
                      <div className="sm:col-span-2 border-t border-slate-200/70 pt-2 flex items-center justify-between text-[11px]">
                        <span className="text-emerald-700 font-semibold">
                          Waktu Check-in: {formatDateTime(scanResult.attendance.checked_in_at)}
                        </span>
                        <PaymentStatusBadge status={scanResult.registration.payment_status} />
                      </div>
                    )}

                    {scanResult.outcome === 'duplicate' && scanResult.previousAttendance && (
                      <div className="sm:col-span-2 border-t border-slate-200/70 pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-amber-700">
                          Waktu check-in sebelumnya:{' '}
                          {formatDateTime(scanResult.previousAttendance.checked_in_at)} (oleh{' '}
                          {scanResult.previousAttendance.checked_in_by_name})
                        </span>
                      </div>
                    )}

                    {scanResult.outcome === 'invalid' &&
                      scanResult.reason === 'pending' && (
                        <div className="sm:col-span-2 border-t border-slate-200/70 pt-2 flex items-center justify-between">
                          <PaymentStatusBadge status={scanResult.registration.payment_status} />
                          <Link
                            to={`/admin/registrations?status=pending&verify=${scanResult.registration.id}`}
                            className="inline-flex items-center gap-1 font-semibold text-teal-600 hover:text-teal-700"
                          >
                            <span>Buka Verifikasi Pembayaran</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      )}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Grid: Camera Scanner & Manual Input */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Camera Scanner Box */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                <Camera className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-800">
                  Pemindai Kamera QR
                </h2>
                <p className="text-xs text-slate-500">
                  Arahkan kamera ke E-Ticket QR Code peserta
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              {cameras.length > 1 && (
                <select
                  aria-label="Pilih perangkat kamera"
                  value={selectedCameraId}
                  disabled={isStartingCamera}
                  onChange={(e) => handleCameraChange(e.target.value)}
                  className="min-h-[44px] sm:min-h-[38px] w-full sm:w-auto sm:max-w-[210px] truncate rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base md:text-xs font-medium text-slate-700 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15 disabled:opacity-60"
                >
                  {cameras.map((cam, index) => (
                    <option key={cam.id} value={cam.id}>
                      {cam.label?.trim() || `Kamera ${index + 1}`}
                    </option>
                  ))}
                </select>
              )}

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <input
                  ref={fileScanInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    void handleScanImageFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileScanInputRef.current?.click()}
                  className="inline-flex min-h-[44px] sm:min-h-[38px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-800"
                >
                  <ImageUp className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-teal-600" />
                  <span>File QR</span>
                </button>

                {isCameraActive ? (
                  <button
                    type="button"
                    onClick={() => void stopCamera()}
                    className="inline-flex min-h-[44px] sm:min-h-[38px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-100"
                  >
                    <CameraOff className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    <span>Matikan Kamera</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isStartingCamera}
                    onClick={() => void startCamera()}
                    className="inline-flex min-h-[44px] sm:min-h-[38px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:opacity-60"
                  >
                    <Camera className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    <span>{isStartingCamera ? 'Mengaktifkan...' : 'Aktifkan Kamera'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {cameraError && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800 leading-relaxed break-words">
              <p className="font-semibold text-amber-700 mb-0.5">Informasi Kamera</p>
              <p>{cameraError}</p>
            </div>
          )}

          {/* Reader Viewport: #qr-reader selalu ter-render dan visible di DOM (tanpa display:none) */}
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 min-h-[300px] sm:min-h-[320px] w-full">
            <div id={QR_READER_ELEMENT_ID} className="min-h-[300px] sm:min-h-[320px] w-full" />

            {/* Overlay placeholder hilang sepenuhnya saat kamera aktif */}
            {!isCameraActive && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/95 px-6 py-10 text-center">
                <div className="space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800 text-teal-400">
                    <QrCode className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-white">
                      {isStartingCamera ? 'Menghubungkan Kamera...' : 'Kamera Belum Aktif'}
                    </p>
                    <p className="mx-auto max-w-xs text-xs text-slate-400 leading-relaxed">
                      {isStartingCamera
                        ? 'Mohon izinkan akses kamera pada browser Anda.'
                        : 'Tekan tombol Aktifkan Kamera di atas untuk mulai memindai QR Code secara langsung, atau gunakan input manual.'}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Container terpisah untuk scanFile agar tidak mengganggu stream DOM #qr-reader */}
          <div id={QR_FILE_SCANNER_ELEMENT_ID} className="hidden" aria-hidden="true" />
        </div>

        {/* Manual Ticket Code Check-in Box */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Keyboard className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-800">
                Input Manual Kode Tiket
              </h2>
              <p className="text-xs text-slate-500">
                Alternatif cepat jika kamera tidak tersedia
              </p>
            </div>
          </div>

          <form onSubmit={handleManualSubmit} className="space-y-3">
            <div>
              <label
                htmlFor="manual-ticket-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Kode Tiket (ticket_code)
              </label>
              <input
                id="manual-ticket-input"
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                placeholder="Contoh: EF-2027-4F9A-8C21"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-base md:text-sm uppercase text-slate-800 placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <button
              type="submit"
              disabled={!manualCode.trim() || isSubmittingManual}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <UserCheck className="h-4 w-4" />
              <span>{isSubmittingManual ? 'Memeriksa Tiket...' : 'Proses Check-in Manual'}</span>
            </button>
          </form>

          {/* Pintasan Simulasi Uji 3 Hasil Notifikasi */}
          {(sampleRegs.validUnchecked?.ticket_code ||
            sampleRegs.alreadyChecked?.ticket_code ||
            sampleRegs.unverified?.ticket_code) && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
              <p className="text-[11px] font-semibold text-slate-500">
                Pintasan Uji Cepat Check-in:
              </p>
              <div className="flex flex-col gap-1.5 text-xs">
                {sampleRegs.validUnchecked?.ticket_code && (
                  <button
                    type="button"
                    disabled={isSubmittingManual}
                    onClick={() =>
                      void handleQuickTestCode(sampleRegs.validUnchecked!.ticket_code!)
                    }
                    className="flex items-center justify-between rounded-lg border border-emerald-200 bg-white px-3 py-2 text-left transition-colors hover:bg-emerald-50/60"
                  >
                    <span className="font-medium text-emerald-700">
                      Tiket Valid Belum Check-in (Hijau)
                    </span>
                    <span className="font-mono text-[11px] text-slate-600">
                      {sampleRegs.validUnchecked.ticket_code}
                    </span>
                  </button>
                )}

                {sampleRegs.alreadyChecked?.ticket_code && (
                  <button
                    type="button"
                    disabled={isSubmittingManual}
                    onClick={() =>
                      void handleQuickTestCode(sampleRegs.alreadyChecked!.ticket_code!)
                    }
                    className="flex items-center justify-between rounded-lg border border-amber-200 bg-white px-3 py-2 text-left transition-colors hover:bg-amber-50/60"
                  >
                    <span className="font-medium text-amber-700">
                      Tiket Sudah Check-in (Kuning)
                    </span>
                    <span className="font-mono text-[11px] text-slate-600">
                      {sampleRegs.alreadyChecked.ticket_code}
                    </span>
                  </button>
                )}

                {sampleRegs.unverified?.ticket_code && (
                  <button
                    type="button"
                    disabled={isSubmittingManual}
                    onClick={() =>
                      void handleQuickTestCode(sampleRegs.unverified!.ticket_code!)
                    }
                    className="flex items-center justify-between rounded-lg border border-rose-200 bg-white px-3 py-2 text-left transition-colors hover:bg-rose-50/60"
                  >
                    <span className="font-medium text-rose-600">
                      Tiket {sampleRegs.unverified.payment_status} (Merah)
                    </span>
                    <span className="font-mono text-[11px] text-slate-600">
                      {sampleRegs.unverified.ticket_code}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Riwayat Check-in Terbaru */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-teal-600" />
            <h2 className="text-base font-bold text-slate-800">Riwayat Check-in Terbaru</h2>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {history.length} catatan terbaru
          </span>
        </div>

        {isLoadingHistory ? (
          <div className="p-5 space-y-2.5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : history.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs sm:text-sm text-slate-500">
            Belum ada peserta yang melakukan check-in presensi.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pl-5 pr-3">Peserta</th>
                    <th className="px-3 py-3">Event</th>
                    <th className="px-3 py-3">Kode Tiket</th>
                    <th className="px-3 py-3">Waktu Check-in</th>
                    <th className="py-3 pl-3 pr-5">Petugas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {history.map((att) => (
                    <tr key={att.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pl-5 pr-3">
                        <p className="font-semibold text-slate-800">{att.participant_name}</p>
                        <p className="text-slate-500">{att.participant_institution}</p>
                      </td>
                      <td className="px-3 py-3.5 max-w-[260px]">
                        <p className="font-medium text-slate-800 truncate">{att.event_title}</p>
                      </td>
                      <td className="px-3 py-3.5 font-mono text-slate-700">{att.ticket_code}</td>
                      <td className="px-3 py-3.5 text-emerald-600 font-medium whitespace-nowrap">
                        {formatDateTime(att.checked_in_at)}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-slate-500">{att.checked_in_by_name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {history.map((att) => (
                <div key={att.id} className="p-4 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-800 truncate">
                      {att.participant_name}
                    </p>
                    <span className="font-mono text-slate-500">{att.ticket_code}</span>
                  </div>
                  <p className="text-slate-700 font-medium line-clamp-1">{att.event_title}</p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                    <span className="text-emerald-600 font-semibold">
                      {formatDateTime(att.checked_in_at)}
                    </span>
                    <span>Oleh {att.checked_in_by_name}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </PageTransition>
  );
}
