/**
 * Menetralkan potensi CSV/Formula Injection di Excel/Calc (sel yang diawali
 * `=`, `+`, `-`, `@`, `\t`, atau `\r`, termasuk jika didahului spasi/whitespace)
 * terlebih dahulu SEBELUM melakukan escaping kutip ganda & pembungkusan RFC 4180.
 */
export function escapeSafeCsvCell(rawValue: unknown): string {
  if (rawValue === null || rawValue === undefined) {
    return '';
  }

  const rawText = String(rawValue);

  // 1. Deteksi & netralkan Formula Injection terlebih dahulu sebelum RFC 4180 quoting
  const startsWithFormulaTrigger =
    /^[\t\r=+\-@]/.test(rawText) || /^[\t\r\n ]*[=+\-@]/.test(rawText);

  let text = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (startsWithFormulaTrigger) {
    text = `'${text}`;
  }

  // 2. Escaping & quoting sesuai standar RFC 4180
  const needsQuotes = /[",\n]/.test(text);
  const escaped = text.replace(/"/g, '""');

  return needsQuotes ? `"${escaped}"` : escaped;
}

/**
 * Membangun string CSV RFC 4180 dengan UTF-8 BOM (\uFEFF) agar tampil rapi di Excel.
 */
export function buildCsvString(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map((h) => escapeSafeCsvCell(h)).join(',');
  const dataLines = rows.map((row) => row.map((cell) => escapeSafeCsvCell(cell)).join(','));
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}
