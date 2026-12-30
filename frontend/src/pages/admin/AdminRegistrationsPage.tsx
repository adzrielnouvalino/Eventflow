import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  X,
  Download,
  Eye,
  CheckCircle2,
  AlertCircle,
  Filter,
  ClipboardCheck,
} from 'lucide-react';
import type { AdminRegistrationItem, EventWithQuota, PaymentStatus } from '../../types';
import { adminService } from '../../services';
import { useAuth } from '../../context/AuthContext';
import { notifyAdminDataChanged } from '../../components/AdminLayout';
import { PageTransition } from '../../components/PageTransition';
import { PaymentStatusBadge } from '../../components/StatusBadge';
import { VerifyPaymentModal } from '../../components/admin/VerifyPaymentModal';
import { formatDateTime, formatRupiah } from '../../utils/format';

type StatusFilter = 'all' | PaymentStatus;

const STATUS_FILTER_TABS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'pending', label: 'Pending' },
  { value: 'verified', label: 'Verified' },
  { value: 'free', label: 'Free' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'expired', label: 'Expired' },
];

const VALID_PAYMENT_STATUSES: PaymentStatus[] = [
  'free',
  'pending',
  'verified',
  'rejected',
  'cancelled',
  'expired',
];

export function AdminRegistrationsPage() {
  const { user: adminUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialStatusParam = searchParams.get('status');
  const initialStatus: StatusFilter =
    initialStatusParam &&
    VALID_PAYMENT_STATUSES.includes(initialStatusParam as PaymentStatus)
      ? (initialStatusParam as PaymentStatus)
      : 'all';

  const initialSearch = searchParams.get('search') ?? '';

  const [events, setEvents] = useState<EventWithQuota[]>([]);
  const [allRegistrations, setAllRegistrations] = useState<AdminRegistrationItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialStatus);
  const [search, setSearch] = useState(initialSearch);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const [activeModalItem, setActiveModalItem] = useState<AdminRegistrationItem | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadAllData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [eventsList, regsList] = await Promise.all([
        adminService.getAdminEvents(),
        adminService.getAdminRegistrations(),
      ]);
      setEvents(eventsList);
      setAllRegistrations(regsList);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Sinkronkan apabila URL memiliki query ?status= atau ?verify=<id>
  useEffect(() => {
    const statusParam = searchParams.get('status');
    if (
      statusParam &&
      VALID_PAYMENT_STATUSES.includes(statusParam as PaymentStatus)
    ) {
      setStatusFilter(statusParam as PaymentStatus);
    }

    const searchParam = searchParams.get('search');
    if (searchParam !== null) {
      setSearch(searchParam);
    }
  }, [searchParams]);

  useEffect(() => {
    const verifyIdParam = searchParams.get('verify');
    if (!verifyIdParam || allRegistrations.length === 0) return;
    const targetId = Number(verifyIdParam);
    const found = allRegistrations.find((r) => r.id === targetId);
    if (found) {
      setActiveModalItem(found);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('verify');
      setSearchParams(nextParams, { replace: true });
    }
  }, [allRegistrations, searchParams, setSearchParams]);

  // Daftar setelah filter Event + Search (untuk menghitung jumlah per tab status secara akurat)
  const baseFilteredByEventAndSearch = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRegistrations.filter((item) => {
      if (selectedEventId !== 'all' && item.event_id !== selectedEventId) {
        return false;
      }
      if (!q) return true;
      return (
        item.user.name.toLowerCase().includes(q) ||
        item.user.email.toLowerCase().includes(q) ||
        (item.ticket_code ?? '').toLowerCase().includes(q) ||
        item.user.institution.toLowerCase().includes(q)
      );
    });
  }, [allRegistrations, selectedEventId, search]);

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: baseFilteredByEventAndSearch.length,
      free: 0,
      pending: 0,
      verified: 0,
      rejected: 0,
      cancelled: 0,
      expired: 0,
    };
    for (const item of baseFilteredByEventAndSearch) {
      counts[item.payment_status] += 1;
    }
    return counts;
  }, [baseFilteredByEventAndSearch]);

  // Hasil akhir data yang sedang difilter (digunakan tabel & tombol Export CSV)
  const filteredRegistrations = useMemo(() => {
    if (statusFilter === 'all') return baseFilteredByEventAndSearch;
    return baseFilteredByEventAndSearch.filter((item) => item.payment_status === statusFilter);
  }, [baseFilteredByEventAndSearch, statusFilter]);

  const handleApprove = async (registrationId: number) => {
    if (!adminUser) return;
    setFeedback(null);
    const updated = await adminService.approveRegistration(registrationId);
    setActiveModalItem(null);
    notifyAdminDataChanged();
    await loadAllData();
    setFeedback({
      type: 'success',
      message: `Pembayaran tiket ${updated.ticket_code ?? `#${updated.id}`} (${updated.user.name}) berhasil di-Approve menjadi Verified. E-Ticket QR peserta kini aktif.`,
    });
  };

  const handleReject = async (registrationId: number, reason: string) => {
    if (!adminUser) return;
    setFeedback(null);
    const updated = await adminService.rejectRegistration(registrationId, reason);
    setActiveModalItem(null);
    notifyAdminDataChanged();
    await loadAllData();
    setFeedback({
      type: 'success',
      message: `Pembayaran ${updated.user.name} (${updated.event.title}) ditolak (Rejected) dan 1 kursi kuota event telah dikembalikan.`,
    });
  };

  const handleExportCsv = async () => {
    if (filteredRegistrations.length === 0 || isExporting) return;
    setFeedback(null);
    setIsExporting(true);
    try {
      await adminService.exportRegistrationsCsv({
        eventId: selectedEventId,
        status: statusFilter,
        search,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal mengekspor laporan CSV.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleResetFilters = () => {
    setSelectedEventId('all');
    setStatusFilter('all');
    setSearch('');
    setSearchParams({}, { replace: true });
  };

  return (
    <PageTransition className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">
            Manajemen Peserta &amp; Verifikasi Bayar
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Periksa bukti transfer, setujui/tolak pembayaran, dan ekspor laporan CSV sesuai filter aktif.
          </p>
        </div>

        <button
          type="button"
          disabled={filteredRegistrations.length === 0 || isExporting}
          onClick={() => void handleExportCsv()}
          className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-4 w-4 text-teal-600" />
          <span>
            {isExporting ? 'Mengekspor CSV...' : `Export CSV (${filteredRegistrations.length})`}
          </span>
        </button>
      </div>

      {/* Filter Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          {/* Filter by Event */}
          <div className="sm:col-span-5">
            <label htmlFor="event-filter" className="block text-[11px] font-semibold text-slate-500 mb-1">
              Filter Berdasarkan Event
            </label>
            <div className="relative">
              <Filter className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <select
                id="event-filter"
                value={selectedEventId}
                onChange={(e) =>
                  setSelectedEventId(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-base md:text-sm text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              >
                <option value="all">Semua Event ({events.length})</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Search Name / Email / Ticket Code */}
          <div className="sm:col-span-7">
            <label htmlFor="reg-search" className="block text-[11px] font-semibold text-slate-500 mb-1">
              Cari Peserta / Email / Kode Tiket
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="reg-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ketik nama, email, instansi, atau EF-2027-..."
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-9 text-base md:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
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
        </div>

        {/* Status Pills */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1">
          <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 sm:pb-0 no-scrollbar">
            {STATUS_FILTER_TABS.map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setStatusFilter(tab.value)}
                  className={`inline-flex shrink-0 min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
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
                    {statusCounts[tab.value]}
                  </span>
                </button>
              );
            })}
          </div>

          {(selectedEventId !== 'all' || statusFilter !== 'all' || search) && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-semibold text-teal-600 hover:text-teal-700"
            >
              Reset filter
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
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

      {/* Registrations Table / Mobile Cards */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-20 rounded-2xl border border-slate-200 bg-white animate-pulse"
            />
          ))}
        </div>
      ) : filteredRegistrations.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-bold text-slate-800">
            Tidak ada pendaftaran sesuai filter saat ini
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Coba pilih event lain, ganti filter status pembayaran, atau bersihkan kata kunci pencarian.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-5 pr-3">Peserta</th>
                  <th className="px-3 py-3">Event &amp; Harga</th>
                  <th className="px-3 py-3">Kode Tiket</th>
                  <th className="px-3 py-3">Status &amp; Presensi</th>
                  <th className="px-3 py-3">Waktu Daftar</th>
                  <th className="py-3 pl-3 pr-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredRegistrations.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 pl-5 pr-3">
                      <p className="font-semibold text-slate-800">{item.user.name}</p>
                      <p className="text-slate-500">{item.user.email}</p>
                      <p className="text-[11px] text-slate-400">{item.user.institution}</p>
                    </td>

                    <td className="px-3 py-3.5 max-w-[240px]">
                      <p className="font-medium text-slate-800 line-clamp-2">{item.event.title}</p>
                      <p
                        className={`mt-0.5 font-semibold ${
                          item.event.price === 0 ? 'text-emerald-600' : 'text-slate-600'
                        }`}
                      >
                        {formatRupiah(item.event.price)}
                      </p>
                    </td>

                    <td className="px-3 py-3.5 font-mono font-medium text-slate-700 whitespace-nowrap">
                      {item.ticket_code ?? '—'}
                    </td>

                    <td className="px-3 py-3.5">
                      <div className="flex flex-col items-start gap-1.5">
                        <PaymentStatusBadge status={item.payment_status} />
                        {item.attendance ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-600">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Hadir</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Belum check-in</span>
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-3.5 text-slate-500 whitespace-nowrap">
                      <p>{formatDateTime(item.created_at)}</p>
                      {item.payment_status === 'pending' && item.payment_deadline && (
                        <p className="mt-0.5 text-[11px] text-amber-600 font-medium">
                          Batas: {formatDateTime(item.payment_deadline)}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                      {item.payment_status === 'pending' ? (
                        <button
                          type="button"
                          onClick={() => setActiveModalItem(item)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-teal-700"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" />
                          <span>Cek Bukti &amp; Verifikasi</span>
                        </button>
                      ) : item.payment_proof_path ? (
                        <button
                          type="button"
                          onClick={() => setActiveModalItem(item)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-800"
                        >
                          <Eye className="h-3.5 w-3.5 text-teal-600" />
                          <span>Lihat Bukti</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">Tanpa bukti bayar</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive Cards */}
          <div className="divide-y divide-slate-100 md:hidden">
            {filteredRegistrations.map((item) => (
              <div key={item.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-800 truncate">{item.user.name}</p>
                    <p className="text-xs text-slate-500 truncate">{item.user.email}</p>
                    <p className="text-[11px] text-slate-400 truncate">{item.user.institution}</p>
                  </div>
                  <PaymentStatusBadge status={item.payment_status} />
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs space-y-1">
                  <p className="font-semibold text-slate-800 line-clamp-1">{item.event.title}</p>
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="font-mono">{item.ticket_code ?? '—'}</span>
                    <span className="font-semibold text-slate-700">
                      {formatRupiah(item.event.price)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{formatDateTime(item.created_at)}</span>
                    {item.attendance ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Hadir</span>
                      </span>
                    ) : (
                      <span className="text-slate-400">Belum check-in</span>
                    )}
                  </div>

                  {item.payment_status === 'pending' ? (
                    <button
                      type="button"
                      onClick={() => setActiveModalItem(item)}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-sm font-semibold text-white shadow-sm"
                    >
                      <ClipboardCheck className="h-4 w-4" />
                      <span>Cek Bukti &amp; Verifikasi</span>
                    </button>
                  ) : item.payment_proof_path ? (
                    <button
                      type="button"
                      onClick={() => setActiveModalItem(item)}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700"
                    >
                      <Eye className="h-4 w-4 text-teal-600" />
                      <span>Lihat Bukti Bayar</span>
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal Preview Bukti Transfer & Verifikasi Mutasi */}
      <VerifyPaymentModal
        isOpen={activeModalItem !== null}
        item={activeModalItem}
        onClose={() => setActiveModalItem(null)}
        onApprove={handleApprove}
        onReject={handleReject}
      />
    </PageTransition>
  );
}
