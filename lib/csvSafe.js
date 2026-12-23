// Neutralise l'injection de formule (=, +, -, @ en tete de cellule, interpretes par Excel/Sheets)
// et applique l'echappement CSV standard (RFC 4180).
export function sanitizeCsvField(value) {
  let field = String(value ?? '');
  if (/^[=+\-@]/.test(field)) {
    field = "'" + field;
  }
  if (/[",\n\r]/.test(field)) {
    field = '"' + field.replace(/"/g, '""') + '"';
  }
  return field;
}

export function rowsToCsv(header, rows) {
  const lines = [header.map(sanitizeCsvField).join(',')];
  for (const row of rows) {
    lines.push(row.map(sanitizeCsvField).join(','));
  }
  return lines.join('\r\n');
}
