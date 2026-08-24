/**
 * Minimal client-side CSV export — no dependency needed for this project's
 * scale. Escapes values containing commas/quotes/newlines per RFC 4180.
 */
function escapeCell(value) {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/**
 * @param {string} filename e.g. 'students.csv'
 * @param {string[]} headers column headers
 * @param {Array<Array<string|number>>} rows row data, same column order as headers
 */
export function downloadCSV(filename, headers, rows) {
  const lines = [headers, ...rows].map((row) => row.map(escapeCell).join(','));
  // Leading BOM so Excel opens UTF-8 (names, etc.) correctly instead of mangling it.
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
