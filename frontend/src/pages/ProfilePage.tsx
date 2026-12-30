import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  LayoutDashboard,
  User as UserIcon,
  CalendarCheck2,
  Bookmark,
  Settings,
  LogOut,
  Pencil,
  Clock,
  CheckCircle2,
  AlertCircle,
  Calendar,
  MapPin,
  ArrowUpRight,
  Ticket,
  Upload,
  Award,
  Trash2,
  Lock,
  Mail,
  Building2,
} from 'lucide-react';
import type {
  BookmarkedEvent,
  ProfileSummary,
  UserAttendanceItem,
} from '../types';
import {
  bookmarkService,
  profileService,
  validateAvatarFile,
} from '../services';
import { useAuth } from '../context/AuthContext';
import { PageTransition } from '../components/PageTransition';
import { UserAvatar } from '../components/UserAvatar';
import { EventBanner } from '../components/EventBanner';
import { PaymentStatusBadge, QuotaIndicator } from '../components/StatusBadge';
import {
  formatDateTime,
  formatEventTime,
  formatFileSize,
  formatRupiah,
  formatShortDate,
} from '../utils/format';

type ProfileTab = 'dashboard' | 'profile' | 'attendances' | 'bookmarks' | 'settings';

const PROFILE_TABS: {
  id: ProfileTab;
  label: string;
  Icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'profile', label: 'Data Diri', Icon: UserIcon },
  { id: 'attendances', label: 'Riwayat Kehadiran', Icon: CalendarCheck2 },
  { id: 'bookmarks', label: 'Bookmark', Icon: Bookmark },
  { id: 'settings', label: 'Pengaturan', Icon: Settings },
];

const VALID_TABS = new Set<ProfileTab>([
  'dashboard',
  'profile',
  'attendances',
  'bookmarks',
  'settings',
]);

export function ProfilePage() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTabParam = searchParams.get('tab') as ProfileTab | null;
  const [activeTab, setActiveTab] = useState<ProfileTab>(
    initialTabParam && VALID_TABS.has(initialTabParam) ? initialTabParam : 'dashboard'
  );

  // Dashboard summary state
  const [summary, setSummary] = useState<ProfileSummary | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  // Attendance history state
  const [attendances, setAttendances] = useState<UserAttendanceItem[]>([]);
  const [isLoadingAttendances, setIsLoadingAttendances] = useState(false);
  const [attendancesLoaded, setAttendancesLoaded] = useState(false);

  // Bookmarks state
  const [bookmarks, setBookmarks] = useState<BookmarkedEvent[]>([]);
  const [isLoadingBookmarks, setIsLoadingBookmarks] = useState(false);
  const [bookmarksLoaded, setBookmarksLoaded] = useState(false);
  const [removingBookmarkId, setRemovingBookmarkId] = useState<number | null>(null);

  // Edit profile form state
  const [nameInput, setNameInput] = useState(user?.name ?? '');
  const [institutionInput, setInstitutionInput] = useState(user?.institution ?? '');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const selectTab = (tab: ProfileTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'dashboard' ? {} : { tab }, { replace: true });
  };

  const loadSummary = useCallback(async () => {
    setIsLoadingSummary(true);
    setSummaryError(null);
    try {
      const data = await profileService.getSummary();
      setSummary(data);
    } catch (err) {
      setSummaryError(
        err instanceof Error ? err.message : 'Gagal memuat ringkasan profil.'
      );
    } finally {
      setIsLoadingSummary(false);
    }
  }, []);

  const loadAttendances = useCallback(async () => {
    setIsLoadingAttendances(true);
    try {
      const data = await profileService.getAttendances();
      setAttendances(data);
      setAttendancesLoaded(true);
    } catch {
      setAttendances([]);
    } finally {
      setIsLoadingAttendances(false);
    }
  }, []);

  const loadBookmarks = useCallback(async () => {
    setIsLoadingBookmarks(true);
    try {
      const data = await bookmarkService.getBookmarks();
      setBookmarks(data);
      setBookmarksLoaded(true);
    } catch {
      setBookmarks([]);
    } finally {
      setIsLoadingBookmarks(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    if (user) {
      setNameInput(user.name);
      setInstitutionInput(user.institution);
    }
  }, [user]);

  useEffect(() => {
    if (activeTab === 'attendances' && !attendancesLoaded) {
      void loadAttendances();
    } else if (activeTab === 'bookmarks' && !bookmarksLoaded) {
      void loadBookmarks();
    }
  }, [activeTab, attendancesLoaded, bookmarksLoaded, loadAttendances, loadBookmarks]);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreviewUrl(null);
      return undefined;
    }
    const objectUrl = URL.createObjectURL(avatarFile);
    setAvatarPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [avatarFile]);

  const handleAvatarSelection = (file: File | undefined) => {
    if (!file) return;
    setProfileFeedback(null);
    try {
      validateAvatarFile(file);
      setAvatarFile(file);
    } catch (err) {
      setAvatarFile(null);
      setProfileFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'File foto profil tidak valid.',
      });
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);
    setIsSavingProfile(true);
    try {
      await profileService.updateProfile({
        name: nameInput,
        institution: institutionInput,
        avatarFile,
      });
      setAvatarFile(null);
      await refreshUser();
      await loadSummary();
      setProfileFeedback({
        type: 'success',
        message: 'Data diri dan foto profil Anda berhasil diperbarui.',
      });
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal memperbarui data diri.',
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleRemoveBookmark = async (eventId: number) => {
    setRemovingBookmarkId(eventId);
    try {
      await bookmarkService.removeBookmark(eventId);
      setBookmarks((prev) => prev.filter((item) => item.id !== eventId));
    } finally {
      setRemovingBookmarkId(null);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (newPassword.length < 8) {
      setPasswordFeedback({
        type: 'error',
        message: 'Password baru minimal 8 karakter.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: 'error',
        message: 'Konfirmasi password baru tidak sesuai.',
      });
      return;
    }

    setIsChangingPassword(true);
    try {
      await profileService.changePassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({
        type: 'success',
        message: 'Password akun Anda berhasil diperbarui.',
      });
    } catch (err) {
      setPasswordFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal memperbarui password.',
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const displayUser = summary?.profile ?? user;

  return (
    <PageTransition className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-9 lg:px-8">
      {/* Mobile Horizontal Tabs (< 768px) */}
      <div className="mb-5 md:hidden">
        <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 no-scrollbar">
          {PROFILE_TABS.map((tab) => {
            const Icon = tab.Icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => selectTab(tab.id)}
                className={`inline-flex shrink-0 min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex shrink-0 min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Desktop 2-Column Layout */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-12 items-start">
        {/* Left Rounded Sidebar (Desktop) */}
        <aside className="hidden md:block md:col-span-3 sticky top-24">
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <p className="px-3 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Menu
            </p>

            <nav className="space-y-1" aria-label="Menu profil pengguna">
              {PROFILE_TABS.map((tab) => {
                const Icon = tab.Icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => selectTab(tab.id)}
                    className={`flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-teal-50 text-teal-600 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="my-3 border-t border-slate-100" />

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* Right Main Content Area */}
        <div className="md:col-span-9 min-w-0 space-y-6">
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <>
              {summaryError && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs sm:text-sm text-rose-600">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{summaryError}</span>
                </div>
              )}

              {/* Welcome Header Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <UserAvatar
                      name={displayUser?.name ?? 'Pengguna'}
                      avatarUrl={displayUser?.avatar_url}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <h1 className="text-lg sm:text-xl font-bold text-slate-800 break-words">
                        Selamat Datang, {displayUser?.name ?? 'Peserta'}
                      </h1>
                      <p className="mt-0.5 text-xs sm:text-sm text-slate-500 truncate">
                        {displayUser?.institution}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400 truncate">
                        {displayUser?.email}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => selectTab('profile')}
                    className="inline-flex min-h-[44px] sm:min-h-[40px] w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5 text-teal-600" />
                    <span>Edit Profil</span>
                  </button>
                </div>
              </div>

              {/* 3 Stat Cards */}
              {isLoadingSummary ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-28 rounded-2xl border border-slate-200 bg-white p-5 animate-pulse"
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-slate-500">Event Diikuti</p>
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                        <Ticket className="h-4 w-4" />
                      </div>
                    </div>
                    <p className="mt-3 text-2xl sm:text-3xl font-bold text-slate-800">
                      {summary?.stats.registered_events_count ?? 0}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">Pendaftaran aktif</p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-slate-500">Sudah Hadir</p>
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                        <CheckCircle2 className="h-4 w-4" />
                      </div>
                    </div>
                    <p className="mt-3 text-2xl sm:text-3xl font-bold text-emerald-600">
                      {summary?.stats.attended_events_count ?? 0}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">Check-in QR tercatat</p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-slate-500">Menunggu Verifikasi</p>
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                        <Clock className="h-4 w-4" />
                      </div>
                    </div>
                    <p
                      className={`mt-3 text-2xl sm:text-3xl font-bold ${
                        (summary?.stats.pending_payments_count ?? 0) > 0
                          ? 'text-amber-600'
                          : 'text-slate-800'
                      }`}
                    >
                      {summary?.stats.pending_payments_count ?? 0}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">Pembayaran pending</p>
                  </div>
                </div>
              )}

              {/* Recent Activities */}
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-800">Aktivitas Terbaru</h2>
                    <p className="text-xs text-slate-500">
                      5 riwayat pendaftaran event terakhir pada akun Anda.
                    </p>
                  </div>
                  <Link
                    to="/my-tickets"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700"
                  >
                    <span>Ke Tiket Saya</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {isLoadingSummary ? (
                  <div className="p-5 space-y-3">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                    ))}
                  </div>
                ) : !summary || summary.recent_activities.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <p className="text-sm font-semibold text-slate-800">
                      Belum ada aktivitas pendaftaran
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Jelajahi katalog untuk mulai mendaftar seminar atau workshop.
                    </p>
                    <Link
                      to="/"
                      className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-teal-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-teal-700"
                    >
                      Jelajahi Katalog Event
                    </Link>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {summary.recent_activities.map((reg) => (
                      <div
                        key={reg.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:px-5 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                            <EventBanner
                              src={reg.event.banner_url}
                              alt={reg.event.title}
                              className="h-full w-full"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-800 line-clamp-1">
                              {reg.event.title}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <PaymentStatusBadge status={reg.payment_status} />
                              {reg.attendance && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-600">
                                  <CheckCircle2 className="h-3 w-3" />
                                  <span>Hadir</span>
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-[11px] text-slate-400">
                              Daftar: {formatDateTime(reg.created_at)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Link
                            to={`/events/${reg.event.slug}`}
                            className="inline-flex min-h-[40px] flex-1 sm:flex-none items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Detail Event
                          </Link>
                          <Link
                            to="/my-tickets"
                            className="inline-flex min-h-[40px] flex-1 sm:flex-none items-center justify-center gap-1 rounded-xl bg-teal-50 border border-teal-200/70 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100"
                          >
                            <Ticket className="h-3.5 w-3.5" />
                            <span>Tiket</span>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {/* TAB 2: DATA DIRI */}
          {activeTab === 'profile' && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm">
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-lg font-bold text-slate-800">Data Diri &amp; Foto Profil</h2>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
                  Perbarui nama lengkap, instansi/kampus, dan foto profil Anda.
                </p>
              </div>

              {profileFeedback && (
                <div
                  className={`mt-5 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs sm:text-sm ${
                    profileFeedback.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-rose-200 bg-rose-50 text-rose-600'
                  }`}
                >
                  {profileFeedback.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                  )}
                  <span>{profileFeedback.message}</span>
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="mt-5 space-y-5">
                {/* Upload & Preview Foto Profil */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <UserAvatar
                    name={nameInput || displayUser?.name || 'Pengguna'}
                    avatarUrl={avatarPreviewUrl ?? displayUser?.avatar_url}
                    size="xl"
                  />
                  <div className="space-y-2 min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-semibold text-slate-800">Foto Profil</p>
                    <p className="text-xs text-slate-500">
                      Format JPG atau PNG, ukuran maksimal 2 MB.
                    </p>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                      onChange={(e) => {
                        handleAvatarSelection(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                      >
                        <Upload className="h-3.5 w-3.5 text-teal-600" />
                        <span>Pilih Foto Baru</span>
                      </button>
                      {avatarFile && (
                        <button
                          type="button"
                          onClick={() => setAvatarFile(null)}
                          className="text-xs font-medium text-rose-600 hover:text-rose-700"
                        >
                          Batal ({avatarFile.name} • {formatFileSize(avatarFile.size)})
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Editable Fields */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="profile-name"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Nama Lengkap <span className="text-rose-600">*</span>
                    </label>
                    <div className="relative">
                      <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        id="profile-name"
                        type="text"
                        required
                        minLength={3}
                        maxLength={150}
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-base md:text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="profile-institution"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Asal Instansi / Kampus <span className="text-rose-600">*</span>
                    </label>
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        id="profile-institution"
                        type="text"
                        required
                        minLength={2}
                        maxLength={150}
                        value={institutionInput}
                        onChange={(e) => setInstitutionInput(e.target.value)}
                        className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-base md:text-sm text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                      />
                    </div>
                  </div>
                </div>

                {/* Read-only Info */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Mail className="h-4 w-4 shrink-0 text-slate-400 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-slate-500">Email Terdaftar (Read-only)</p>
                      <p className="mt-0.5 font-semibold text-slate-800 truncate">
                        {displayUser?.email}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Calendar className="h-4 w-4 shrink-0 text-slate-400 mt-0.5" />
                    <div>
                      <p className="text-slate-500">Tanggal Bergabung</p>
                      <p className="mt-0.5 font-semibold text-slate-800">
                        {displayUser?.created_at ? formatDateTime(displayUser.created_at) : '-'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2 border-t border-slate-100">
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:opacity-60"
                  >
                    <span>{isSavingProfile ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* TAB 3: RIWAYAT KEHADIRAN */}
          {activeTab === 'attendances' && (
            <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
                <h2 className="text-lg font-bold text-slate-800">Riwayat Kehadiran</h2>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
                  Daftar event &amp; seminar yang telah Anda hadiri (check-in QR tercatat).
                </p>
              </div>

              {isLoadingAttendances ? (
                <div className="p-5 space-y-3">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-24 rounded-xl bg-slate-100 animate-pulse" />
                  ))}
                </div>
              ) : attendances.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                    <CalendarCheck2 className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-800">Belum ada riwayat kehadiran</p>
                  <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                    Riwayat kehadiran akan muncul otomatis setelah E-Ticket QR Anda dipindai panitia
                    di lokasi acara.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {attendances.map((item) => (
                    <div
                      key={item.attendance_id}
                      className="flex flex-col sm:flex-row gap-4 p-5 hover:bg-slate-50/60 transition-colors"
                    >
                      <Link
                        to={`/events/${item.event_slug}`}
                        className="h-32 sm:h-24 sm:w-36 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                      >
                        <EventBanner
                          src={item.event_banner_url}
                          alt={item.event_title}
                          className="h-full w-full"
                        />
                      </Link>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-600">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Hadir</span>
                          </span>
                          <span className="font-mono text-xs text-slate-500">
                            #{item.ticket_code}
                          </span>
                        </div>

                        <Link
                          to={`/events/${item.event_slug}`}
                          className="block text-sm sm:text-base font-bold text-slate-800 hover:text-teal-600 break-words"
                        >
                          {item.event_title}
                        </Link>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-teal-600" />
                            {formatShortDate(item.event_date)} • {formatEventTime(item.event_date)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {item.event_location}
                          </span>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
                          <span className="text-xs font-medium text-emerald-700">
                            Check-in pada: {formatDateTime(item.checked_in_at)}
                          </span>

                          <button
                            type="button"
                            disabled
                            title="Fitur E-Sertifikat PDF akan tersedia pada fase berikutnya"
                            className="inline-flex min-h-[40px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-1.5 text-xs font-medium text-slate-400 cursor-not-allowed"
                          >
                            <Award className="h-3.5 w-3.5" />
                            <span>E-Sertifikat — Segera Hadir</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 4: BOOKMARK */}
          {activeTab === 'bookmarks' && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-lg font-bold text-slate-800">Event Tersimpan (Bookmark)</h2>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
                  Kumpulan seminar dan workshop yang Anda simpan untuk ditinjau nanti.
                </p>
              </div>

              {isLoadingBookmarks ? (
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {[1, 2].map((n) => (
                    <div
                      key={n}
                      className="h-56 rounded-2xl border border-slate-200 bg-slate-50 animate-pulse"
                    />
                  ))}
                </div>
              ) : bookmarks.length === 0 ? (
                <div className="px-4 py-12 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                    <Bookmark className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-800">Belum ada event di-bookmark</p>
                  <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                    Klik ikon bookmark pada kartu event di Katalog atau halaman Detail untuk
                    menyimpannya di sini.
                  </p>
                  <Link
                    to="/"
                    className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-teal-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-teal-700"
                  >
                    Lihat Katalog Event
                  </Link>
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {bookmarks.map((ev) => (
                    <article
                      key={ev.id}
                      className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                    >
                      <Link
                        to={`/events/${ev.slug}`}
                        className="relative block aspect-[16/9] bg-slate-100 overflow-hidden"
                      >
                        <EventBanner
                          src={ev.banner_url}
                          alt={ev.title}
                          className="h-full w-full"
                        />
                        <span
                          className={`absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-sm ${
                            ev.price === 0
                              ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                              : 'bg-white/95 text-slate-800 border border-slate-200'
                          }`}
                        >
                          {formatRupiah(ev.price)}
                        </span>
                      </Link>

                      <div className="flex flex-1 flex-col p-4">
                        <Link
                          to={`/events/${ev.slug}`}
                          className="text-sm sm:text-base font-bold text-slate-800 line-clamp-2 hover:text-teal-600"
                        >
                          {ev.title}
                        </Link>

                        <div className="mt-2 space-y-1 text-xs text-slate-500">
                          <p className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                            <span>
                              {formatShortDate(ev.event_date)} • {formatEventTime(ev.event_date)}
                            </span>
                          </p>
                          <p className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">{ev.location}</span>
                          </p>
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-100 space-y-3">
                          <QuotaIndicator
                            quota={ev.quota}
                            remainingQuota={ev.remaining_quota}
                            compact
                          />

                          <div className="flex items-center gap-2">
                            <Link
                              to={`/events/${ev.slug}`}
                              className="inline-flex min-h-[44px] sm:min-h-[38px] flex-1 items-center justify-center gap-1 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                            >
                              <span>Lihat Detail</span>
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                            <button
                              type="button"
                              disabled={removingBookmarkId === ev.id}
                              onClick={() => void handleRemoveBookmark(ev.id)}
                              title="Hapus dari bookmark"
                              aria-label={`Hapus bookmark ${ev.title}`}
                              className="inline-flex min-h-[44px] sm:min-h-[38px] min-w-[44px] sm:min-w-[38px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 disabled:opacity-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 5: PENGATURAN (GANTI PASSWORD) */}
          {activeTab === 'settings' && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm">
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-lg font-bold text-slate-800">Pengaturan Keamanan</h2>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
                  Perbarui password akun Anda secara berkala (minimal 8 karakter).
                </p>
              </div>

              {passwordFeedback && (
                <div
                  className={`mt-5 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs sm:text-sm ${
                    passwordFeedback.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-rose-200 bg-rose-50 text-rose-600'
                  }`}
                >
                  {passwordFeedback.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                  )}
                  <span>{passwordFeedback.message}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword} className="mt-5 max-w-lg space-y-4">
                <div>
                  <label
                    htmlFor="current-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Password Saat Ini
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      id="current-password"
                      type="password"
                      required
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Masukkan password saat ini"
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-base md:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="new-account-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Password Baru
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      id="new-account-password"
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimal 8 karakter"
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-base md:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="confirm-new-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Konfirmasi Password Baru
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      id="confirm-new-password"
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi password baru"
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-base md:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isChangingPassword}
                    className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:opacity-60"
                  >
                    {isChangingPassword ? 'Memperbarui...' : 'Perbarui Password'}
                  </button>
                </div>
              </form>
            </section>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
