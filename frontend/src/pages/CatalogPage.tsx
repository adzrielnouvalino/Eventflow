import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search,
  X,
  Calendar,
  MapPin,
  ArrowUpRight,
  Sparkles,
  CalendarX2,
  Bookmark,
} from 'lucide-react';
import type { EventFilterType, EventWithQuota } from '../types';
import { bookmarkService, eventService } from '../services';
import { useAuth } from '../context/AuthContext';
import { PageTransition } from '../components/PageTransition';
import { EventBanner } from '../components/EventBanner';
import { QuotaIndicator } from '../components/StatusBadge';
import { formatEventTime, formatRupiah, formatShortDate } from '../utils/format';

const FILTER_OPTIONS: { value: EventFilterType; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'free', label: 'Gratis' },
  { value: 'paid', label: 'Berbayar' },
  { value: 'upcoming', label: 'Akan Datang' },
];

export function CatalogPage() {
  const { isAuthenticated } = useAuth();
  const [events, setEvents] = useState<EventWithQuota[]>([]);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<EventFilterType>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<number>>(new Set());
  const [togglingBookmarkId, setTogglingBookmarkId] = useState<number | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setBookmarkedIds(new Set());
      return;
    }
    let active = true;
    const loadBookmarks = async () => {
      try {
        const list = await bookmarkService.getBookmarks();
        if (active) {
          setBookmarkedIds(new Set(list.map((b) => b.id)));
        }
      } catch {
        // Abaikan jika gagal memuat daftar bookmark
      }
    };
    void loadBookmarks();
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const handleToggleBookmark = async (e: React.MouseEvent, eventId: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated || togglingBookmarkId === eventId) return;

    const currentlySaved = bookmarkedIds.has(eventId);
    setTogglingBookmarkId(eventId);

    // Optimistic update
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (currentlySaved) next.delete(eventId);
      else next.add(eventId);
      return next;
    });

    try {
      if (currentlySaved) {
        await bookmarkService.removeBookmark(eventId);
      } else {
        await bookmarkService.addBookmark(eventId);
      }
    } catch {
      // Rollback jika gagal
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        if (currentlySaved) next.add(eventId);
        else next.delete(eventId);
        return next;
      });
    } finally {
      setTogglingBookmarkId(null);
    }
  };

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);

    const timer = setTimeout(async () => {
      try {
        const data = await eventService.getPublicEvents({
          search,
          filter: activeFilter,
        });
        if (!cancelled) {
          setEvents(data);
        }
      } catch (err) {
        if (!cancelled) {
          setEvents([]);
          setError(err instanceof Error ? err.message : 'Gagal memuat daftar event.');
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, activeFilter]);

  const handleResetFilter = () => {
    setSearch('');
    setActiveFilter('all');
  };

  return (
    <PageTransition>
      {/* Header Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-11 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-600/20 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-600">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Katalog Event &amp; Seminar Terkurasi</span>
            </span>
            <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-800">
              Temukan Seminar &amp; Workshop Berikutnya
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-500 leading-relaxed">
              Pendaftaran cepat di bawah 60 detik dengan pemantauan kuota kursi secara real-time
              dan penerbitan E-Ticket QR Code instan.
            </p>
          </div>

          {/* Search & Filter Controls */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari judul event atau lokasi..."
                aria-label="Cari event"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-9 text-base md:text-sm text-slate-800 placeholder:text-slate-400 transition-colors focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Bersihkan pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 sm:pb-0 no-scrollbar">
              {FILTER_OPTIONS.map((opt) => {
                const isActive = activeFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setActiveFilter(opt.value)}
                    className={`shrink-0 min-h-[44px] sm:min-h-[38px] rounded-xl px-4 py-2 text-xs sm:text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-teal-600 text-white shadow-sm'
                        : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Grid */}
      <section className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
        <div className="mb-5 flex items-center justify-between text-xs sm:text-sm text-slate-500">
          <span>
            {isLoading ? 'Memuat daftar event...' : `Menampilkan ${events.length} event`}
          </span>
          {(search || activeFilter !== 'all') && (
            <button
              type="button"
              onClick={handleResetFilter}
              className="font-medium text-teal-600 hover:text-teal-700"
            >
              Reset filter
            </button>
          )}
        </div>

        {error && (
          <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-xs sm:text-sm text-rose-600">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 animate-pulse"
              >
                <div className="aspect-[16/9] w-full rounded-xl bg-slate-100" />
                <div className="mt-4 h-4 w-1/3 rounded bg-slate-100" />
                <div className="mt-2.5 h-5 w-5/6 rounded bg-slate-100" />
                <div className="mt-4 h-3 w-2/3 rounded bg-slate-100" />
                <div className="mt-5 h-2 w-full rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <CalendarX2 className="h-6 w-6" />
            </div>
            <h2 className="text-base font-bold text-slate-800">Tidak ada event yang cocok</h2>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              Coba gunakan kata kunci pencarian lain atau ubah filter kategori event di atas.
            </p>
            <button
              type="button"
              onClick={handleResetFilter}
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-teal-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-teal-700"
            >
              Tampilkan Semua Event
            </button>
          </div>
        ) : (
          <motion.div
            initial="hidden"
            animate="visible"
            variants={{
              hidden: {},
              visible: {
                transition: {
                  staggerChildren: 0.05,
                },
              },
            }}
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {events.map((event) => {
              const isFull = event.remaining_quota <= 0;
              const isClosed =
                event.status === 'closed' || new Date(event.event_date).getTime() <= Date.now();

              return (
                <motion.article
                  key={event.id}
                  variants={{
                    hidden: { opacity: 0, y: 12 },
                    visible: {
                      opacity: 1,
                      y: 0,
                      transition: { duration: 0.22, ease: 'easeOut' },
                    },
                  }}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-200 hover:border-teal-600/40 hover:shadow-md"
                >
                  <Link to={`/events/${event.slug}`} className="relative block aspect-[16/9] overflow-hidden bg-slate-100">
                    <EventBanner
                      src={event.banner_url}
                      alt={event.title}
                      className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    {/* Price Pill */}
                    <div className="absolute left-3 top-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm ${
                          event.price === 0
                            ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                            : 'bg-white/95 text-slate-800 border border-slate-200 backdrop-blur'
                        }`}
                      >
                        {formatRupiah(event.price)}
                      </span>
                    </div>

                    {/* Status Pill & Bookmark Button */}
                    <div className="absolute right-3 top-3 flex items-center gap-1.5">
                      {(isClosed || isFull) && (
                        <>
                          {isClosed ? (
                            <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100/95 px-2.5 py-1 text-xs font-medium text-slate-600 backdrop-blur">
                              Selesai
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50/95 px-2.5 py-1 text-xs font-semibold text-rose-600 backdrop-blur">
                              Kuota Penuh
                            </span>
                          )}
                        </>
                      )}

                      {isAuthenticated && (
                        <button
                          type="button"
                          disabled={togglingBookmarkId === event.id}
                          onClick={(e) => void handleToggleBookmark(e, event.id)}
                          title={
                            bookmarkedIds.has(event.id)
                              ? 'Hapus dari bookmark'
                              : 'Simpan ke bookmark'
                          }
                          aria-label={
                            bookmarkedIds.has(event.id)
                              ? `Hapus bookmark ${event.title}`
                              : `Bookmark ${event.title}`
                          }
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-full border shadow-sm backdrop-blur transition-colors ${
                            bookmarkedIds.has(event.id)
                              ? 'border-teal-200 bg-teal-600 text-white hover:bg-teal-700'
                              : 'border-slate-200/90 bg-white/95 text-slate-600 hover:text-teal-600 hover:bg-white'
                          }`}
                        >
                          <Bookmark
                            className={`h-4 w-4 ${bookmarkedIds.has(event.id) ? 'fill-current' : ''}`}
                          />
                        </button>
                      )}
                    </div>
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="space-y-1.5 text-xs text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                        <span>
                          {formatShortDate(event.event_date)} • {formatEventTime(event.event_date)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{event.location}</span>
                      </div>
                    </div>

                    <Link to={`/events/${event.slug}`} className="mt-3 block">
                      <h2 className="text-base font-bold text-slate-800 line-clamp-2 transition-colors group-hover:text-teal-600">
                        {event.title}
                      </h2>
                    </Link>

                    <p className="mt-2 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {event.description}
                    </p>

                    <div className="mt-auto pt-5">
                      <QuotaIndicator
                        quota={event.quota}
                        remainingQuota={event.remaining_quota}
                        compact
                      />

                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5">
                        <span className="text-xs text-slate-500">
                          Kapasitas {event.quota} peserta
                        </span>
                        <Link
                          to={`/events/${event.slug}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 transition-colors hover:text-teal-700"
                        >
                          <span>Lihat Detail</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </motion.div>
        )}
      </section>
    </PageTransition>
  );
}
