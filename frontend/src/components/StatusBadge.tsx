import {
  CheckCircle2,
  Clock,
  XCircle,
  Ban,
  Ticket,
  Globe,
  FileEdit,
  Lock,
} from 'lucide-react';
import type { EventStatus, PaymentStatus } from '../types';

interface StatusBadgeProps {
  status: PaymentStatus;
  size?: 'sm' | 'md';
}

const STATUS_CONFIG: Record<
  PaymentStatus,
  {
    label: string;
    classes: string;
    Icon: typeof CheckCircle2;
  }
> = {
  free: {
    label: 'Gratis • Aktif',
    classes: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    Icon: Ticket,
  },
  verified: {
    label: 'Terverifikasi',
    classes: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    Icon: CheckCircle2,
  },
  pending: {
    label: 'Menunggu Verifikasi',
    classes: 'bg-amber-50 text-amber-600 border-amber-200',
    Icon: Clock,
  },
  rejected: {
    label: 'Pembayaran Ditolak',
    classes: 'bg-rose-50 text-rose-600 border-rose-200',
    Icon: XCircle,
  },
  cancelled: {
    label: 'Dibatalkan',
    classes: 'bg-slate-100 text-slate-500 border-slate-200',
    Icon: Ban,
  },
  expired: {
    label: 'Kedaluwarsa',
    classes: 'bg-slate-100 text-slate-600 border-slate-200',
    Icon: Clock,
  },
};

export function PaymentStatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];
  const Icon = config.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium ${
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs sm:text-sm'
      } ${config.classes}`}
    >
      <Icon className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
      <span>{config.label}</span>
    </span>
  );
}

const EVENT_STATUS_CONFIG: Record<
  EventStatus,
  {
    label: string;
    classes: string;
    Icon: typeof Globe;
  }
> = {
  open: {
    label: 'Open (Aktif)',
    classes: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    Icon: Globe,
  },
  draft: {
    label: 'Draft',
    classes: 'bg-amber-50 text-amber-600 border-amber-200',
    Icon: FileEdit,
  },
  closed: {
    label: 'Closed',
    classes: 'bg-slate-100 text-slate-500 border-slate-200',
    Icon: Lock,
  },
};

export function EventStatusBadge({ status }: { status: EventStatus }) {
  const config = EVENT_STATUS_CONFIG[status];
  const Icon = config.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${config.classes}`}
    >
      <Icon className="h-3.5 w-3.5" />
      <span>{config.label}</span>
    </span>
  );
}

interface QuotaBarProps {
  quota: number;
  remainingQuota: number;
  compact?: boolean;
}

export function QuotaIndicator({ quota, remainingQuota, compact = false }: QuotaBarProps) {
  const used = Math.max(0, quota - remainingQuota);
  const percentageUsed = quota > 0 ? Math.min(100, Math.round((used / quota) * 100)) : 100;

  const isFull = remainingQuota <= 0;
  const isLow = !isFull && (remainingQuota <= 5 || remainingQuota / quota <= 0.15);

  const barColor = isFull
    ? 'bg-rose-600'
    : isLow
      ? 'bg-amber-600'
      : 'bg-teal-600';

  const textColor = isFull
    ? 'text-rose-600 font-semibold'
    : isLow
      ? 'text-amber-600 font-medium'
      : 'text-emerald-600 font-medium';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-500">
          {compact ? 'Sisa Kuota' : `Terisi ${used} dari ${quota} kursi`}
        </span>
        <span className={textColor}>
          {isFull ? 'Kuota Penuh' : `Tersisa ${remainingQuota} kursi`}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${percentageUsed}%` }}
        />
      </div>
    </div>
  );
}
