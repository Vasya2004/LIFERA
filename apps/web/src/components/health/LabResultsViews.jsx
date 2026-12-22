'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, FileText, FlaskConical, Plus, Sparkles, Upload, X } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { GlassPanel } from '@/components/home/HomeWidgets';
import { labReportApi, labResultApi } from '@/lib/health';
import { LAB_FILE_ACCEPT, LAB_FILE_MAX_BYTES, LAB_STATUS, countLabDeviations, labFileError } from '@/lib/health-labs';
import { useLabReports } from '@/hooks/useHealth';
import { todayISO } from '@/lib/doit-dates';

const EMPTY_ROW = () => ({ marker: '', value_text: '', numeric_value: '', unit: '', reference_range: '', status: 'unknown' });

function formatDate(day) {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${day}T00:00:00`));
}

function Status({ value }) {
  const item = LAB_STATUS[value] ?? LAB_STATUS.unknown;
  const classes = {
    normal: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    low: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    high: 'border-orange-500/35 bg-orange-500/10 text-orange-700 dark:text-orange-300',
    unknown: 'border-[var(--h-border)] bg-[var(--h-chip)] text-[var(--h-sub)]',
  };
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] ${classes[item.tone]}`}>{item.label}</span>;
}

function FileUpload({ file, onChange, error }) {
  return <div>
    <label className="flex cursor-pointer flex-col items-center rounded-2xl border border-dashed border-[var(--h-border)] bg-[var(--h-chip)] px-4 py-5 text-center transition-colors hover:bg-[var(--h-dim)]">
      <Upload size={20} className="mb-2 text-[var(--h-accent)]" />
      <span className="text-sm font-medium">{file ? file.name : 'Выбрать файл анализа'}</span>
      <span className="h-sub mt-1 text-xs">PDF, JPG, PNG, WEBP или CSV · до 10 МБ</span>
      <input className="sr-only" type="file" accept={LAB_FILE_ACCEPT} onChange={(event) => onChange(event.target.files?.[0] ?? null)} />
    </label>
    {error && <p className="mt-2 text-sm text-[var(--h-danger)]">{error}</p>}
  </div>;
}

function ReportForm({ onClose, onSaved }) {
  const router = useRouter();
  const [mode, setMode] = useState('file');
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('Чекап');
  const [laboratory, setLaboratory] = useState('');
  const [collectedOn, setCollectedOn] = useState(todayISO());
  const [rows, setRows] = useState([EMPTY_ROW()]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function updateRow(index, key, value) {
    setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value } : row)));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!title.trim()) return setError('Введите название чекапа.');
    if (mode === 'file') {
      const validationError = labFileError(file);
      if (validationError) return setError(validationError);
    }
    const meaningfulRows = rows.filter((row) => row.marker.trim() && row.value_text.trim());
    if (mode === 'manual' && meaningfulRows.length === 0) return setError('Добавьте хотя бы один показатель.');
    setBusy(true);
    let upload = null;
    try {
      if (mode === 'file') upload = await labReportApi.uploadFile(file);
      const report = await labReportApi.create({
        title: title.trim(),
        laboratory: laboratory.trim() || null,
        collected_on: collectedOn,
        file_path: upload?.path ?? null,
        file_name: upload?.name ?? null,
        file_mime_type: upload?.mimeType ?? null,
        analysis_status: 'ready',
      });
      if (meaningfulRows.length) {
        await labResultApi.createMany(report.id, meaningfulRows.map((row) => ({
          ...row,
          numeric_value: row.numeric_value === '' ? null : Number(row.numeric_value),
          unit: row.unit || null,
          reference_range: row.reference_range || null,
        })));
      }
      onSaved?.(report);
      onClose();
      router.push(`/health/labs/${report.id}`);
    } catch (submitError) {
      if (upload?.path) {
        // Файл уже закрыт в Storage; не оставляем его без карточки, если запись не сохранилась.
        const clientError = submitError instanceof Error ? submitError.message : 'Не удалось сохранить анализ.';
        setError(clientError);
      } else {
        setError(submitError instanceof Error ? submitError.message : 'Не удалось сохранить анализ.');
      }
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="space-y-4">
    <div className="grid grid-cols-2 rounded-2xl bg-[var(--h-chip)] p-1 text-sm">
      <button type="button" onClick={() => setMode('file')} className={`rounded-xl px-3 py-2 transition-colors ${mode === 'file' ? 'bg-[var(--h-surface)] font-medium shadow-sm' : 'h-sub'}`}>Файл</button>
      <button type="button" onClick={() => setMode('manual')} className={`rounded-xl px-3 py-2 transition-colors ${mode === 'manual' ? 'bg-[var(--h-surface)] font-medium shadow-sm' : 'h-sub'}`}>Вручную</button>
    </div>
    <p className="h-sub text-sm">{mode === 'file' ? 'Файл останется только в вашем закрытом хранилище. Распознавание ИИ запускается отдельно.' : 'Добавьте показатели из бланка — их можно будет просматривать как таблицу.'}</p>
    <label className="block text-sm"><span className="h-sub mb-1.5 block">Название</span><input value={title} onChange={(event) => setTitle(event.target.value)} className="h-input w-full px-3 py-2.5" placeholder="Например, Общий чекап" maxLength={140} /></label>
    <div className="grid grid-cols-2 gap-3">
      <label className="block text-sm"><span className="h-sub mb-1.5 block">Дата</span><input value={collectedOn} onChange={(event) => setCollectedOn(event.target.value)} type="date" className="h-input w-full px-3 py-2.5" /></label>
      <label className="block text-sm"><span className="h-sub mb-1.5 block">Лаборатория</span><input value={laboratory} onChange={(event) => setLaboratory(event.target.value)} className="h-input w-full px-3 py-2.5" placeholder="Необязательно" maxLength={140} /></label>
    </div>
    {mode === 'file' ? <FileUpload file={file} error={file && file.size > LAB_FILE_MAX_BYTES ? 'Размер файла не должен превышать 10 МБ.' : ''} onChange={setFile} /> : <div className="space-y-3">{rows.map((row, index) => <div key={index} className="rounded-2xl border border-[var(--h-border)] p-3"><div className="mb-2 flex justify-between"><p className="text-sm font-medium">Показатель {index + 1}</p>{rows.length > 1 && <button type="button" onClick={() => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))} className="h-sub hover:text-[var(--h-danger)]" aria-label="Удалить показатель"><X size={16} /></button>}</div><div className="grid grid-cols-2 gap-2"><input className="h-input min-w-0 px-2.5 py-2 text-sm" value={row.marker} onChange={(event) => updateRow(index, 'marker', event.target.value)} placeholder="Показатель *" /><input className="h-input min-w-0 px-2.5 py-2 text-sm" value={row.value_text} onChange={(event) => updateRow(index, 'value_text', event.target.value)} placeholder="Значение *" /><input className="h-input min-w-0 px-2.5 py-2 text-sm" value={row.unit} onChange={(event) => updateRow(index, 'unit', event.target.value)} placeholder="Единица" /><input className="h-input min-w-0 px-2.5 py-2 text-sm" value={row.reference_range} onChange={(event) => updateRow(index, 'reference_range', event.target.value)} placeholder="Референс" /></div><select className="h-input mt-2 w-full px-2.5 py-2 text-sm" value={row.status} onChange={(event) => updateRow(index, 'status', event.target.value)}>{Object.entries(LAB_STATUS).map(([key, option]) => <option key={key} value={key}>{option.label}</option>)}</select></div>)}<button type="button" onClick={() => setRows((current) => [...current, EMPTY_ROW()])} className="text-sm font-medium text-[var(--h-accent)]">+ Добавить показатель</button></div>}
    {error && <p className="text-sm text-[var(--h-danger)]">{error}</p>}
    <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="h-chip px-4 py-2 text-sm">Отмена</button><button disabled={busy} className="h-accent px-4 py-2 text-sm font-medium disabled:opacity-60">{busy ? 'Сохраняем…' : mode === 'file' ? 'Сохранить файл' : 'Сохранить результаты'}</button></div>
  </form>;
}

function ReportsState({ reports, loading, error }) {
  if (loading) return <div className="grid gap-4 md:grid-cols-2" aria-busy="true"><div className="home-skeleton-shimmer h-48 rounded-[1.35rem]" /><div className="home-skeleton-shimmer h-48 rounded-[1.35rem]" /></div>;
  if (error) return <p className="rounded-2xl border border-red-300/60 bg-red-500/15 px-4 py-3 text-sm">Не удалось загрузить анализы. Обновите страницу.</p>;
  if (reports.length === 0) return <GlassPanel icon={FlaskConical} title="Пока нет анализов"><p className="h-sub text-sm">Добавьте файл бланка или внесите показатели вручную. Исходный файл останется приватным.</p></GlassPanel>;
  return <div className="grid gap-4 md:grid-cols-2">{reports.map((report) => <Link key={report.id} href={`/health/labs/${report.id}`} className="h-glass group block p-5 transition-transform hover:-translate-y-0.5 active:scale-[0.99]"><div className="flex items-start justify-between gap-3"><span className="h-tile"><FlaskConical size={18} /></span>{report.file_path && <span className="h-sub text-xs">Файл сохранён</span>}</div><h2 className="mt-5 text-lg font-medium">{report.title}</h2><p className="h-sub mt-1 text-sm">{formatDate(report.collected_on)}{report.laboratory ? ` · ${report.laboratory}` : ''}</p><p className="h-sub mt-4 text-sm">{report.ai_summary || 'Откройте карточку, чтобы увидеть показатели и отклонения.'}</p></Link>)}</div>;
}

export function LabReportsPage() {
  const query = useLabReports();
  const [open, setOpen] = useState(false);
  const reports = query.data ?? [];
  return <div className="space-y-5"><header className="flex flex-wrap items-start justify-between gap-3"><div><Link href="/health" className="h-sub inline-flex items-center gap-1 text-sm transition-colors hover:text-[var(--h-text)]"><ArrowLeft size={15} /> Здоровье</Link><h1 className="mt-2 text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Анализы</h1><p className="h-sub mt-1 max-w-xl text-sm">Чекапы, результаты и отклонения — в одном закрытом разделе.</p></div><button type="button" onClick={() => setOpen(true)} className="h-chip px-4 py-2 text-sm font-medium"><Plus size={15} /> Добавить анализ</button></header><section className="rounded-2xl border border-[var(--h-border)] bg-[var(--h-chip)] px-4 py-3"><p className="text-sm">ИИ помогает извлечь показатели из файла, но не ставит диагнозы. Перед сохранением результат всегда можно проверить.</p></section><ReportsState reports={reports} loading={query.isLoading} error={query.isError} /><Modal open={open} onClose={() => setOpen(false)} title="Добавить анализ"><ReportForm onClose={() => setOpen(false)} /></Modal></div>;
}

function DraftReview({ draft, onCancel, onSave, busy }) {
  return <div className="space-y-4"><p className="h-sub text-sm">Проверьте распознанные данные. Они будут добавлены как результаты из ИИ; исходный файл не изменится.</p>{draft.summary && <p className="rounded-2xl bg-[var(--h-chip)] p-3 text-sm">{draft.summary}</p>}<div className="max-h-[42vh] overflow-y-auto rounded-2xl border border-[var(--h-border)]">{draft.results.map((row, index) => <div key={`${row.marker}-${index}`} className="border-b border-[var(--h-border)] px-3 py-3 last:border-b-0"><div className="flex items-start justify-between gap-3"><p className="font-medium text-sm">{row.marker}</p><Status value={row.status} /></div><p className="mt-1 text-sm">{row.value_text}{row.unit ? ` ${row.unit}` : ''}</p>{row.reference_range && <p className="h-sub mt-1 text-xs">Референс: {row.reference_range}</p>}</div>)}</div>{draft.results.length === 0 && <p className="h-sub text-sm">Показатели не распознаны. Можно внести их вручную.</p>}<p className="h-sub text-xs">Это не медицинская интерпретация. Вопросы по отклонениям лучше обсудить с врачом.</p><div className="flex justify-end gap-2"><button type="button" onClick={onCancel} className="h-chip px-4 py-2 text-sm">Отмена</button><button type="button" disabled={busy || draft.results.length === 0} onClick={onSave} className="h-accent px-4 py-2 text-sm font-medium disabled:opacity-60">{busy ? 'Сохраняем…' : 'Подтвердить и сохранить'}</button></div></div>;
}

export function LabReportDetail({ id }) {
  const router = useRouter();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [consent, setConsent] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void labReportApi.get(id)
      .then((nextReport) => { if (active) setReport(nextReport); })
      .catch((loadError) => { if (active) setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить анализ.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);
  const results = report?.lab_results ?? [];
  const deviations = countLabDeviations(results);

  async function runAi() {
    if (!consent) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/health/labs/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reportId: id, consent: true }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Не удалось распознать файл.');
      setConsentOpen(false);
      setDraft(body.draft);
    } catch (aiError) {
      setError(aiError instanceof Error ? aiError.message : 'Не удалось распознать файл.');
    } finally {
      setBusy(false);
    }
  }

  async function saveDraft() {
    if (!draft) return;
    setBusy(true);
    try {
      await labResultApi.createMany(id, draft.results, 'ai');
      await labReportApi.update(id, { ai_summary: draft.summary || null, analyzed_at: new Date().toISOString(), analysis_status: 'ready' });
      setDraft(null);
      setReport(await labReportApi.get(id));
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Не удалось сохранить результаты.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!report || !window.confirm('Удалить анализ и все его показатели?')) return;
    try { await labReportApi.remove(report); router.push('/health/labs'); } catch (removeError) { setError(removeError instanceof Error ? removeError.message : 'Не удалось удалить анализ.'); }
  }

  if (loading) return <div className="grid gap-4 md:grid-cols-2" aria-busy="true"><div className="home-skeleton-shimmer h-56 rounded-[1.35rem]" /><div className="home-skeleton-shimmer h-56 rounded-[1.35rem]" /></div>;
  if (!report) return <div className="space-y-4"><Link href="/health/labs" className="h-sub inline-flex items-center gap-1 text-sm"><ArrowLeft size={15} /> Анализы</Link><p className="rounded-2xl border border-red-300/60 bg-red-500/15 px-4 py-3 text-sm">{error || 'Анализ не найден.'}</p></div>;

  return <div className="space-y-4"><header className="flex flex-wrap items-start justify-between gap-3"><div><Link href="/health/labs" className="h-sub inline-flex items-center gap-1 text-sm transition-colors hover:text-[var(--h-text)]"><ArrowLeft size={15} /> Анализы</Link><h1 className="mt-2 text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">{report.title}</h1><p className="h-sub mt-1 text-sm">{formatDate(report.collected_on)}{report.laboratory ? ` · ${report.laboratory}` : ''}</p></div><div className="flex flex-wrap gap-2">{report.file_path && <button type="button" onClick={() => labReportApi.openFile(report.file_path).catch((openError) => setError(openError.message))} className="h-chip px-4 py-2 text-sm"><FileText size={15} /> Открыть файл</button>}{report.file_path && <button type="button" onClick={() => setConsentOpen(true)} className="h-accent px-4 py-2 text-sm font-medium"><Sparkles size={15} /> Распознать с ИИ</button>}</div></header>{error && <p className="rounded-2xl border border-red-300/60 bg-red-500/15 px-4 py-3 text-sm">{error}</p>}<div className="grid gap-4 md:grid-cols-3"><GlassPanel icon={FlaskConical} title="Показатели"><p className="text-[34px] font-light leading-none">{results.length}</p><p className="h-sub mt-2 text-sm">сохранено</p></GlassPanel><GlassPanel icon={FlaskConical} title="Отклонения"><p className="text-[34px] font-light leading-none">{deviations}</p><p className="h-sub mt-2 text-sm">{deviations ? 'проверьте с врачом' : 'среди отмеченных результатов'}</p></GlassPanel><GlassPanel icon={FileText} title="Источник"><p className="text-lg font-medium">{report.file_path ? 'Файл сохранён' : 'Вручную'}</p><p className="h-sub mt-2 text-sm">{report.file_name || 'Показатели внесены вручную'}</p></GlassPanel></div>{report.ai_summary && <GlassPanel icon={Sparkles} title="Кратко по файлу"><p className="text-sm">{report.ai_summary}</p><p className="h-sub mt-3 text-xs">Автоматическое извлечение не заменяет медицинскую консультацию.</p></GlassPanel>}<GlassPanel icon={FlaskConical} title="Результаты" period={results.length ? `${deviations} отклонения` : undefined}>{results.length === 0 ? <p className="h-sub text-sm">{report.file_path ? 'Нажмите «Распознать с ИИ» или внесите значения вручную при добавлении следующего анализа.' : 'Показатели появятся здесь после добавления.'}</p> : <div className="overflow-x-auto"><table className="w-full min-w-[38rem] text-left text-sm"><thead className="h-sub text-xs"><tr><th className="pb-3 font-normal">Показатель</th><th className="pb-3 font-normal">Значение</th><th className="pb-3 font-normal">Референс</th><th className="pb-3 font-normal">Статус</th></tr></thead><tbody>{results.map((row) => <tr key={row.id} className="border-t border-[var(--h-border)]"><td className="py-3 font-medium">{row.marker}</td><td className="py-3">{row.value_text}{row.unit ? ` ${row.unit}` : ''}</td><td className="h-sub py-3">{row.reference_range || '—'}</td><td className="py-3"><Status value={row.status} /></td></tr>)}</tbody></table></div>}</GlassPanel><button type="button" onClick={remove} className="h-sub text-sm hover:text-[var(--h-danger)]">Удалить анализ</button><Modal open={consentOpen} onClose={() => setConsentOpen(false)} title="Распознать файл с ИИ"><div className="space-y-4"><p className="text-sm">LIFERA отправит копию выбранного файла в OpenAI только для извлечения показателей, значений, референсов и отметок бланка.</p><p className="h-sub text-sm">ИИ не ставит диагноз и не назначает лечение. После обработки вы проверите результат перед сохранением.</p><label className="flex items-start gap-3 rounded-2xl bg-[var(--h-chip)] p-3 text-sm"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5" /><span>Я понимаю, что файл с медицинскими данными будет отправлен в OpenAI для распознавания.</span></label><div className="flex justify-end gap-2"><button type="button" onClick={() => setConsentOpen(false)} className="h-chip px-4 py-2 text-sm">Отмена</button><button type="button" disabled={!consent || busy} onClick={runAi} className="h-accent px-4 py-2 text-sm font-medium disabled:opacity-60">{busy ? 'Распознаём…' : 'Продолжить'}</button></div></div></Modal><Modal open={draft != null} onClose={() => setDraft(null)} title="Проверить результат">{draft && <DraftReview draft={draft} busy={busy} onCancel={() => setDraft(null)} onSave={saveDraft} />}</Modal></div>;
}
