export function formatRupiah(amount: number): string {
  if (amount <= 0) return 'Gratis';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatEventDate(dateIso: string): string {
  const date = new Date(dateIso);
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatShortDate(dateIso: string): string {
  const date = new Date(dateIso);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatEventTime(dateIso: string): string {
  const date = new Date(dateIso);
  const timeStr = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return `${timeStr.replace('.', ':')} WIB`;
}

export function formatDateTime(dateIso: string): string {
  const date = new Date(dateIso);
  const datePart = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
  const timePart = formatEventTime(dateIso);
  return `${datePart}, ${timePart}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getRemainingDeadlineText(deadlineIso: string | null): {
  expired: boolean;
  label: string;
} {
  if (!deadlineIso) {
    return { expired: false, label: '-' };
  }
  const diffMs = new Date(deadlineIso).getTime() - Date.now();
  if (diffMs <= 0) {
    return { expired: true, label: 'Batas waktu pembayaran berakhir' };
  }
  const totalMinutes = Math.floor(diffMs / (1000 * 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) {
    return { expired: false, label: `${hours} jam ${minutes} menit tersisa` };
  }
  return { expired: false, label: `${minutes} menit tersisa` };
}
