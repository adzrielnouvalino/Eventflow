import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  AlertCircle,
  Sparkles,
  Image as ImageIcon,
  Upload,
} from 'lucide-react';
import type { EventStatus, EventUpsertPayload, EventWithQuota } from '../../types';
import { EventBanner } from '../EventBanner';
import {
  isoToLocalDatetimeInput,
  localDatetimeInputToIso,
  slugifyTitle,
} from '../../utils/slug';
import { formatFileSize, formatRupiah } from '../../utils/format';

interface EventFormModalProps {
  isOpen: boolean;
  editingEvent: EventWithQuota | null;
  onClose: () => void;
  onSave: (payload: EventUpsertPayload) => Promise<void>;
}

const DEFAULT_BANNER_PRESETS = [
  'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80',
];

export function EventFormModal({
  isOpen,
  editingEvent,
  onClose,
  onSave,
}: EventFormModalProps) {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [description, setDescription] = useState('');
  const [eventDateLocal, setEventDateLocal] = useState('');
  const [location, setLocation] = useState('');
  const [quota, setQuota] = useState('50');
  const [price, setPrice] = useState('0');
  const [status, setStatus] = useState<EventStatus>('open');
  const [bannerUrl, setBannerUrl] = useState(DEFAULT_BANNER_PRESETS[0]);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [localBannerPreviewUrl, setLocalBannerPreviewUrl] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const bannerFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setBannerFile(null);
      return;
    }
    setError(null);
    setIsSubmitting(false);
    setBannerFile(null);

    if (editingEvent) {
      setTitle(editingEvent.title);
      setSlug(editingEvent.slug);
      setSlugManuallyEdited(true);
      setDescription(editingEvent.description);
      setEventDateLocal(isoToLocalDatetimeInput(editingEvent.event_date));
      setLocation(editingEvent.location);
      setQuota(String(editingEvent.quota));
      setPrice(String(editingEvent.price));
      setStatus(editingEvent.status);
      setBannerUrl(editingEvent.banner_url);
    } else {
      const nextMonth = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000);
      nextMonth.setHours(9, 0, 0, 0);
      setTitle('');
      setSlug('');
      setSlugManuallyEdited(false);
      setDescription('');
      setEventDateLocal(isoToLocalDatetimeInput(nextMonth.toISOString()));
      setLocation('');
      setQuota('60');
      setPrice('0');
      setStatus('open');
      setBannerUrl(DEFAULT_BANNER_PRESETS[0]);
    }
  }, [isOpen, editingEvent]);

  useEffect(() => {
    if (!bannerFile) {
      setLocalBannerPreviewUrl(null);
      return undefined;
    }
    const objectUrl = URL.createObjectURL(bannerFile);
    setLocalBannerPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [bannerFile]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugManuallyEdited) {
      setSlug(slugifyTitle(val));
    }
  };

  const handleBannerFileUpload = (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('File gambar banner harus berformat JPG, PNG, atau WEBP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Ukuran gambar banner maksimal 2 MB.');
      return;
    }
    setError(null);
    setBannerFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      const eventDateIso = localDatetimeInputToIso(eventDateLocal);
      const parsedQuota = Number(quota);
      const parsedPrice = Number(price);

      setIsSubmitting(true);
      await onSave({
        title,
        slug: slug || slugifyTitle(title),
        description,
        event_date: eventDateIso,
        location,
        quota: parsedQuota,
        price: parsedPrice,
        banner_url: bannerUrl,
        banner_file: bannerFile,
        status,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data event.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const previewSrc = localBannerPreviewUrl ?? bannerUrl;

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
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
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
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  {editingEvent ? 'Edit Event' : 'Tambah Event Baru'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Perubahan langsung disimpan ke database dan disinkronkan ke katalog publik.
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                aria-label="Tutup modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {error && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-600">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Judul & Slug Otomatis */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Judul Event <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="Contoh: Seminar Nasional Cloud Engineering 2027"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base md:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      Slug URL <span className="text-rose-600">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setSlug(slugifyTitle(title));
                        setSlugManuallyEdited(false);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-600 hover:text-teal-700"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Buat otomatis dari judul</span>
                    </button>
                  </div>
                  <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-500 focus-within:border-teal-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-600/15">
                    <span className="shrink-0 select-none font-mono text-slate-400">
                      /events/
                    </span>
                    <input
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => {
                        setSlugManuallyEdited(true);
                        setSlug(slugifyTitle(e.target.value));
                      }}
                      placeholder="slug-otomatis-event"
                      className="min-h-[44px] w-full bg-transparent py-2.5 pl-1 font-mono text-base md:text-xs text-slate-800 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Tanggal, Lokasi */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tanggal &amp; Jam Pelaksanaan <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={eventDateLocal}
                    onChange={(e) => setEventDateLocal(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base md:text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Lokasi / Media <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Contoh: Auditorium UI / Zoom Webinar"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base md:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  />
                </div>
              </div>

              {/* Kuota, Harga, Status */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Kuota Kursi <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={editingEvent ? Math.max(1, editingEvent.registered_count) : 1}
                    value={quota}
                    onChange={(e) => setQuota(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base md:text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  />
                  {editingEvent && editingEvent.registered_count > 0 && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Terisi aktif: {editingEvent.registered_count} kursi
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Harga Tiket (IDR) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={1000}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base md:text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  />
                  <p className="mt-1 text-[11px] font-medium text-teal-600">
                    Tampilan: {formatRupiah(Number(price) || 0)}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Status Publikasi <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as EventStatus)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base md:text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  >
                    <option value="open">open (Dibuka Publik)</option>
                    <option value="draft">draft (Disembunyikan)</option>
                    <option value="closed">closed (Ditutup)</option>
                  </select>
                </div>
              </div>

              {/* Deskripsi */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Deskripsi Event <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan topik bahasan, fasilitas peserta, dan jadwal acara..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base md:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                />
              </div>

              {/* Banner URL + Upload Multipart + Preview */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    URL / Upload Gambar Banner (JPG/PNG/WEBP, maks. 2 MB)
                  </label>
                  <input
                    ref={bannerFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      handleBannerFileUpload(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <div className="flex items-center gap-3">
                    {bannerFile && (
                      <button
                        type="button"
                        onClick={() => setBannerFile(null)}
                        className="text-xs font-medium text-slate-500 hover:text-rose-600"
                      >
                        Batalkan file
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => bannerFileRef.current?.click()}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Unggah File Gambar</span>
                    </button>
                  </div>
                </div>

                {bannerFile ? (
                  <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-700">
                    <span className="font-medium truncate">
                      File terpilih: {bannerFile.name} ({formatFileSize(bannerFile.size)})
                    </span>
                    <span className="shrink-0 font-semibold">Upload via server</span>
                  </div>
                ) : (
                  <div className="relative">
                    <ImageIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={bannerUrl}
                      onChange={(e) => setBannerUrl(e.target.value)}
                      placeholder="https://images.unsplash.com/..."
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-base md:text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                    />
                  </div>
                )}

                {/* Live Preview */}
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 aspect-[21/9]">
                  <EventBanner
                    key={previewSrc}
                    src={previewSrc}
                    alt={title || 'Preview Banner Event'}
                    className="h-full w-full"
                  />
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="min-h-[44px] w-full sm:w-auto rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-[44px] w-full sm:w-auto rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:opacity-60"
                >
                  {isSubmitting
                    ? 'Menyimpan...'
                    : editingEvent
                      ? 'Simpan Perubahan Event'
                      : 'Publikasikan / Simpan Event'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
