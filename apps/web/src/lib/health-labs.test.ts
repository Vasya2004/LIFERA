import { describe, expect, it } from 'vitest';
import { countLabDeviations, labFileError, normalizeLabDraft } from './health-labs';

describe('lab results helpers', () => {
  it('keeps only valid, bounded rows from an AI draft', () => {
    const draft = normalizeLabDraft({
      summary: '  Найден общий анализ крови.  ',
      results: [
        { marker: ' Гемоглобин ', value_text: '135', numeric_value: 135, unit: ' г/л ', reference_range: ' 130–160 ', status: 'normal' },
        { marker: '', value_text: 'ignore', status: 'high' },
        { marker: 'Ферритин', value_text: '18', numeric_value: '18', status: 'invalid' },
      ],
    });

    expect(draft.summary).toBe('Найден общий анализ крови.');
    expect(draft.results).toEqual([
      { marker: 'Гемоглобин', value_text: '135', numeric_value: 135, unit: 'г/л', reference_range: '130–160', status: 'normal' },
      { marker: 'Ферритин', value_text: '18', numeric_value: null, unit: null, reference_range: null, status: 'unknown' },
    ]);
  });

  it('counts only explicit high and low deviations', () => {
    expect(countLabDeviations([{ status: 'normal' }, { status: 'low' }, { status: 'high' }, { status: 'unknown' }])).toBe(2);
  });

  it('rejects unsupported or oversized files before upload', () => {
    expect(labFileError({ type: 'application/pdf', size: 100 })).toBeNull();
    expect(labFileError({ type: 'application/zip', size: 100 })).toMatch(/PDF/);
    expect(labFileError({ type: 'application/pdf', size: 11 * 1024 * 1024 })).toMatch(/10 МБ/);
  });
});
