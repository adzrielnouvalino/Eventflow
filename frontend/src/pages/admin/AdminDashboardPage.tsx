import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CalendarCheck2,
  Users,
  Clock,
  UserCheck,
  ArrowRight,
  QrCode,
  Plus,
  CheckCircle2,
  ClipboardCheck,
} from 'lucide-react';
import type { AdminDashboardStats, AdminRegistrationItem } from '../../types';
import { adminService } from '../../services';
import { PageTransition } from '../../components/PageTransition';
import { PaymentStatusBadge } from '../../components/StatusBadge';
import { formatDateTime, formatRupiah } from '../../utils/format';

export function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [recentRegs, setRecentRegs] = useState<AdminRegistrationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadSummary = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await adminService.getDashboardSummary();
      setStats(data.stats);
      setRecentRegs(data.recentRegistrations);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const statCards = stats
    ? [
        {
          title: 'Total Event Aktif',
          value: String(stats.active_events_count),
          subtitle: `${stats.draft_events_count} draft • ${stats.closed_events_count} ditutup`,
          Icon: CalendarCheck2,
          iconWrap: 'bg-teal-50 text-teal-600',
          valueColor: 'text-slate-800',
          linkTo: '/admin/events',
          linkLabel: 'Kelola event',
        },
        {
          title: 'Total Peserta Terdaftar',
          value: String(stats.total_registered_participants),
          subtitle: 'Aktif (tidak termasuk cancelled & rejected)',
          Icon: Users,
          iconWrap: 'bg-slate-100 text-slate-700',
          valueColor: 'text-slate-800',
          linkTo: '/admin/registrations',
          linkLabel: 'Lihat peserta',
        },
        {
          title: 'Menunggu Verifikasi',
          value: String(stats.pending_verifications_count),
          subtitle:
            stats.pending_verifications_count > 0
              ? 'Bukti transfer perlu diperiksa'
              : 'Semua bukti bayar telah diproses',
          Icon: Clock,
          iconWrap: 'bg-amber-50 text-amber-600',
          valueColor:
            stats.pending_verifications_count > 0 ? 'text-amber-600' : 'text-slate-800',
          linkTo: '/admin/registrations?status=pending',
          linkLabel: 'Verifikasi sekarang',
        },
        {
          title: 'Tingkat Kehadiran',
          value: `${stats.attendance_rate}%`,
          subtitle: `${stats.checked_in_count} hadir dari ${stats.total_registered_participants} terdaftar`,
          Icon: UserCheck,
          iconWrap: 'bg-emerald-50 text-emerald-600',
          valueColor: 'text-emerald-600',
          linkTo: '/admin/scanner',
          linkLabel: 'Buka QR Scanner',
        },
      ]
    : [];

  return (
    <PageTransition className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">
            Dashboard Ringkasan
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ringkasan operasional event, verifikasi pembayaran, dan presensi QR secara real-time.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
          <Link
            to="/admin/scanner"
            className="inline-flex min-h-[44px] sm:min-h-[40px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
          >
            <QrCode className="h-4 w-4 text-teal-600" />
            <span>Scan QR Presensi</span>
          </Link>
          <Link
            to="/admin/events?action=new"
            className="inline-flex min-h-[44px] sm:min-h-[40px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Event</span>
          </Link>
        </div>
      </div>

      {/* 4 Stat Cards */}
      {isLoading || !stats ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-36 rounded-2xl border border-slate-200 bg-white p-5 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <motion.div
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: { transition: { staggerChildren: 0.05 } },
          }}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          {statCards.map((card) => {
            const Icon = card.Icon;
            return (
              <motion.div
                key={card.title}
                variants={{
                  hidden: { opacity: 0, y: 10 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.2 } },
                }}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-semibold text-slate-500">{card.title}</p>
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.iconWrap}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <p className={`mt-3 text-2xl sm:text-3xl font-bold ${card.valueColor}`}>
                    {card.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{card.subtitle}</p>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <Link
                    to={card.linkTo}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700"
                  >
                    <span>{card.linkLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      {/* Recent Registrations Section */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-800">Pendaftar Terbaru</h2>
            <p className="text-xs text-slate-500">
              Ringkasan pendaftaran peserta lintas event beserta pintasan verifikasi pembayaran.
            </p>
          </div>
          <Link
            to="/admin/registrations"
            className="inline-flex items-center gap-1 self-start sm:self-auto text-xs font-semibold text-teal-600 hover:text-teal-700"
          >
            <span>Lihat Semua Pendaftar</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {isLoading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : recentRegs.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            Belum ada data pendaftaran peserta.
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
                    <th className="px-3 py-3">Waktu Daftar</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="py-3 pl-3 pr-5 text-right">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {recentRegs.map((reg) => (
                    <tr key={reg.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 pl-5 pr-3">
                        <p className="font-semibold text-slate-800">{reg.user.name}</p>
                        <p className="text-slate-500">{reg.user.email}</p>
                      </td>
                      <td className="px-3 py-3.5 max-w-[230px]">
                        <p className="font-medium text-slate-800 truncate">{reg.event.title}</p>
                        <p className="text-slate-500">{formatRupiah(reg.event.price)}</p>
                      </td>
                      <td className="px-3 py-3.5 font-mono text-slate-700">
                        {reg.ticket_code ?? '—'}
                      </td>
                      <td className="px-3 py-3.5 text-slate-500">
                        {formatDateTime(reg.created_at)}
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <PaymentStatusBadge status={reg.payment_status} />
                          {reg.attendance && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-600">
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Hadir</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right">
                        {reg.payment_status === 'pending' ? (
                          <Link
                            to={`/admin/registrations?status=pending&verify=${reg.id}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-100"
                          >
                            <ClipboardCheck className="h-3.5 w-3.5" />
                            <span>Verifikasi</span>
                          </Link>
                        ) : (
                          <Link
                            to={`/admin/registrations?search=${encodeURIComponent(
                              reg.ticket_code ?? reg.user.email
                            )}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-800"
                          >
                            <span>Detail</span>
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="divide-y divide-slate-100 md:hidden">
              {recentRegs.map((reg) => (
                <div key={reg.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800 truncate">
                        {reg.user.name}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{reg.user.email}</p>
                    </div>
                    <PaymentStatusBadge status={reg.payment_status} />
                  </div>

                  <p className="text-xs font-medium text-slate-700 line-clamp-1">
                    {reg.event.title}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                    <span className="font-mono text-slate-500 truncate">{reg.ticket_code ?? '—'}</span>
                    {reg.payment_status === 'pending' ? (
                      <Link
                        to={`/admin/registrations?status=pending&verify=${reg.id}`}
                        className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 font-semibold text-amber-700"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        <span>Verifikasi</span>
                      </Link>
                    ) : (
                      <Link
                        to={`/admin/registrations?search=${encodeURIComponent(
                          reg.ticket_code ?? reg.user.email
                        )}`}
                        className="inline-flex min-h-[40px] shrink-0 items-center font-semibold text-teal-600 px-2"
                      >
                        Lihat Detail →
                      </Link>
                    )}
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
