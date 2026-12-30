/**
 * Mengubah judul event menjadi URL slug bersih.
 */
export function slugifyTitle(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Konversi ISO datetime string menjadi nilai input[type="datetime-local"] (YYYY-MM-DDTHH:mm)
 * sesuai zona waktu lokal perangkat.
 */
export function isoToLocalDatetimeInput(isoStr: string): string {
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

/**
 * Konversi nilai input[type="datetime-local"] menjadi ISO string yang valid.
 */
export function localDatetimeInputToIso(localValue: string): string {
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Format tanggal dan jam event tidak valid.');
  }
  return date.toISOString();
}
