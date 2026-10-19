const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/csv',
]);

export const LAB_FILE_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.csv,application/pdf,image/jpeg,image/png,image/webp,text/csv';
export const LAB_FILE_MAX_BYTES = 10 * 1024 * 1024;

export const LAB_STATUS = {
  normal: { label: 'В пределах референса', tone: 'normal' },
  low: { label: 'Ниже референса', tone: 'low' },
  high: { label: 'Выше референса', tone: 'high' },
  unknown: { label: 'Без оценки', tone: 'unknown' },
};

export function isAllowedLabFile(file) {
  return Boolean(file && ALLOWED_TYPES.has(file.type) && file.size <= LAB_FILE_MAX_BYTES);
}

export function labFileError(file) {
  if (!file) return 'Выберите файл.';
  if (!ALLOWED_TYPES.has(file.type)) return 'Подойдут PDF, JPG, PNG, WEBP или CSV.';
  if (file.size > LAB_FILE_MAX_BYTES) return 'Размер файла не должен превышать 10 МБ.';
  return null;
}

export function countLabDeviations(results) {
  return results.filter((item) => item.status === 'low' || item.status === 'high').length;
}

export function normalizeLabDraft(raw) {
  if (!raw || typeof raw !== 'object') return { summary: '', results: [] };
  const rows = Array.isArray(raw.results) ? raw.results : [];
  return {
    summary: typeof raw.summary === 'string' ? raw.summary.trim().slice(0, 2000) : '',
    results: rows
      .filter((row) => row && typeof row === 'object' && typeof row.marker === 'string' && typeof row.value_text === 'string')
      .slice(0, 120)
      .map((row) => ({
        marker: row.marker.trim().slice(0, 140),
        value_text: row.value_text.trim().slice(0, 140),
        numeric_value: typeof row.numeric_value === 'number' && Number.isFinite(row.numeric_value) ? row.numeric_value : null,
        unit: typeof row.unit === 'string' ? row.unit.trim().slice(0, 48) || null : null,
        reference_range: typeof row.reference_range === 'string' ? row.reference_range.trim().slice(0, 140) || null : null,
        status: ['normal', 'low', 'high', 'unknown'].includes(row.status) ? row.status : 'unknown',
      }))
      .filter((row) => row.marker && row.value_text),
  };
}
