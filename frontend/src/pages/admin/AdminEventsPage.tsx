import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  ExternalLink,
  Calendar,
  MapPin,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';
import type { EventStatus, EventUpsertPayload, EventWithQuota } from '../../types';
import { adminService } from '../../services';
import { notifyAdminDataChanged } from '../../components/AdminLayout';
import { PageTransition } from '../../components/PageTransition';
import { EventBanner } from '../../components/EventBanner';
import { EventStatusBadge, QuotaIndicator } from '../../components/StatusBadge';
import { EventFormModal } from '../../components/admin/EventFormModal';
import { formatEventTime, formatRupiah, formatShortDate } from '../../utils/format';

type StatusTab = 'all' | EventStatus;

const STATUS_TABS: { value: StatusTab; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'open', label: 'Open' },
  { value: 'draft', label: 'Draft' },
  { value: 'closed', label: 'Closed' },
];

export function AdminEventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [allEvents, setAllEvents] = useState<EventWithQuota[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusTab>('all');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventWithQuota | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<EventWithQuota | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await adminService.getAdminEvents();
      setAllEvents(list);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  // Buka modal tambah event jika diakses dengan ?action=new dari Dashboard
  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      setEditingEvent(null);
      setIsFormOpen(true);
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const counts = useMemo(() => {
    const map: Record<StatusTab, number> = {
      all: allEvents.length,
      open: 0,
      draft: 0,
      closed: 0,
    };
    for (const ev of allEvents) {
      map[ev.status] += 1;
    }
    return map;
  }, [allEvents]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEvents.filter((ev) => {
      if (statusFilter !== 'all' && ev.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.slug.toLowerCase().includes(q) ||
        ev.location.toLowerCase().includes(q)
      );
    });
  }, [allEvents, statusFilter, search]);

  const handleOpenCreate = () => {
    setFeedback(null);
    setEditingEvent(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (ev: EventWithQuota) => {
    setFeedback(null);
    setEditingEvent(ev);
    setIsFormOpen(true);
  };

  const handleSaveEvent = async (payload: EventUpsertPayload) => {
    if (editingEvent) {
      await adminService.updateEvent(editingEvent.id, payload);
      setFeedback({
        type: 'success',
        message: `Event "${payload.title}" berhasil diperbarui.`,
      });
    } else {
      await adminService.createEvent(payload);
      setFeedback({
        type: 'success',
        message: `Event baru "${payload.title}" berhasil ditambahkan.`,
      });
    }
    setIsFormOpen(false);
    setEditingEvent(null);
    notifyAdminDataChanged();
    await loadEvents();
  };

  const handleQuickStatusChange = async (ev: EventWithQuota, nextStatus: EventStatus) => {
    if (ev.status === nextStatus) return;
    setFeedback(null);
    try {
      await adminService.updateEventStatus(ev.id, nextStatus);
      notifyAdminDataChanged();
      await loadEvents();
      setFeedback({
        type: 'success',
        message: `Status "${ev.title}" diubah menjadi "${nextStatus}".`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal mengubah status event.',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setFeedback(null);
    try {
      const deletedTitle = deleteTarget.title;
      await adminService.deleteEvent(deleteTarget.id);
      setDeleteTarget(null);
      notifyAdminDataChanged();
      await loadEvents();
      setFeedback({
        type: 'success',
        message: `Event "${deletedTitle}" telah dihapus.`,
      });
    } catch (err) {
      setDeleteTarget(null);
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menghapus event.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <PageTransition className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">
            Manajemen Event
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Tambah, perbarui kuota &amp; jadwal, atur status publikasi (`draft`, `open`, `closed`), atau hapus event.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Event</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 sm:pb-0 no-scrollbar">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`inline-flex shrink-0 min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {counts[tab.value]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul, slug, atau lokasi..."
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-8 text-base md:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Feedback Notice */}
      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-2xl border p-4 text-xs sm:text-sm ${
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

      {/* Events List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-24 rounded-2xl border border-slate-200 bg-white animate-pulse"
            />
          ))}
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-bold text-slate-800">Tidak ada event ditemukan</p>
          <p className="mt-1 text-xs text-slate-500">
            Ubah filter pencarian atau tambahkan event baru.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-5 pr-3">Event</th>
                  <th className="px-3 py-3">Jadwal &amp; Harga</th>
                  <th className="px-3 py-3 w-52">Sisa Kuota</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="py-3 pl-3 pr-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 pl-5 pr-3">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                          <EventBanner
                            src={ev.banner_url}
                            alt={ev.title}
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 max-w-xs">
                          <p className="font-bold text-slate-800 line-clamp-1">{ev.title}</p>
                          <p className="font-mono text-[11px] text-slate-400 truncate">
                            /{ev.slug}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 truncate">
                            <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                            <span className="truncate">{ev.location}</span>
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <p className="font-medium text-slate-800">
                        {formatShortDate(ev.event_date)} • {formatEventTime(ev.event_date)}
                      </p>
                      <p
                        className={`mt-0.5 font-semibold ${
                          ev.price === 0 ? 'text-emerald-600' : 'text-slate-700'
                        }`}
                      >
                        {formatRupiah(ev.price)}
                      </p>
                    </td>

                    <td className="px-3 py-3.5">
                      <QuotaIndicator quota={ev.quota} remainingQuota={ev.remaining_quota} />
                    </td>

                    <td className="px-3 py-3.5">
                      <div className="flex flex-col items-start gap-1.5">
                        <EventStatusBadge status={ev.status} />
                        <select
                          aria-label={`Ubah status ${ev.title}`}
                          value={ev.status}
                          onChange={(e) =>
                            handleQuickStatusChange(ev, e.target.value as EventStatus)
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 focus:border-teal-600 focus:outline-none"
                        >
                          <option value="open">Set: open</option>
                          <option value="draft">Set: draft</option>
                          <option value="closed">Set: closed</option>
                        </select>
                      </div>
                    </td>

                    <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {ev.status !== 'draft' && (
                          <Link
                            to={`/events/${ev.slug}`}
                            title="Lihat halaman publik"
                            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:bg-slate-50 hover:text-teal-600"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(ev)}
                          title="Edit event"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition-colors hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5 text-teal-600" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ev)}
                          title="Hapus event"
                          className="rounded-lg border border-slate-200 bg-white p-2 text-rose-600 transition-colors hover:border-rose-200 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive Cards */}
          <div className="divide-y divide-slate-100 md:hidden">
            {filteredEvents.map((ev) => (
              <div key={ev.id} className="p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                    <EventBanner src={ev.banner_url} alt={ev.title} className="h-full w-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <EventStatusBadge status={ev.status} />
                      <span
                        className={`text-xs font-bold ${
                          ev.price === 0 ? 'text-emerald-600' : 'text-slate-800'
                        }`}
                      >
                        {formatRupiah(ev.price)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-slate-800 line-clamp-2">
                      {ev.title}
                    </p>
                  </div>
                </div>

                <div className="space-y-1 text-xs text-slate-500">
                  <p className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                    <span>
                      {formatShortDate(ev.event_date)} • {formatEventTime(ev.event_date)}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{ev.location}</span>
                  </p>
                </div>

                <QuotaIndicator quota={ev.quota} remainingQuota={ev.remaining_quota} />

                <div className="flex flex-col gap-2.5 pt-1">
                  <select
                    aria-label={`Status ${ev.title}`}
                    value={ev.status}
                    onChange={(e) => handleQuickStatusChange(ev, e.target.value as EventStatus)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base md:text-xs font-medium text-slate-700"
                  >
                    <option value="open">Status: open</option>
                    <option value="draft">Status: draft</option>
                    <option value="closed">Status: closed</option>
                  </select>

                  <div className="flex items-center gap-2">
                    {ev.status !== 'draft' && (
                      <Link
                        to={`/events/${ev.slug}`}
                        aria-label={`Lihat halaman publik ${ev.title}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(ev)}
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
                    >
                      <Pencil className="h-4 w-4 text-teal-600" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(ev)}
                      aria-label={`Hapus ${ev.title}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Event */}
      <EventFormModal
        isOpen={isFormOpen}
        editingEvent={editingEvent}
        onClose={() => {
          setIsFormOpen(false);
          setEditingEvent(null);
        }}
        onSave={handleSaveEvent}
      />

      {/* Modal Konfirmasi Hapus Event */}
      <AnimatePresence>
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isDeleting && setDeleteTarget(null)}
              className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="relative z-10 w-[calc(100vw-2rem)] sm:w-full sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-800">Hapus Event Ini?</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Event yang dihapus akan hilang dari katalog publik.
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
                <p className="font-bold text-slate-800">{deleteTarget.title}</p>
                <p className="text-slate-500">
                  Peserta aktif terdaftar saat ini:{' '}
                  <strong className="text-slate-700">{deleteTarget.registered_count} orang</strong>
                </p>
              </div>

              <div className="mt-5 flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteTarget(null)}
                  className="min-h-[44px] w-full sm:w-auto rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  className="min-h-[44px] w-full sm:w-auto rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-60"
                >
                  {isDeleting ? 'Menghapus...' : 'Ya, Hapus Event'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
}
