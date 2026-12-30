/**
 * Mengubah judul event menjadi URL slug bersih.
 * Diselaraskan 100% dengan frontend/src/utils/slug.ts.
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
