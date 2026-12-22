import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { normalizeLabDraft } from '@/lib/health-labs';

export const runtime = 'nodejs';

const MAX_FILE_BYTES = 10 * 1024 * 1024;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function extractOutputText(response: unknown) {
  if (!response || typeof response !== 'object') return '';
  const root = response as Record<string, unknown>;
  if (typeof root.output_text === 'string') return root.output_text;
  const output = Array.isArray(root.output) ? root.output : [];
  const content = output.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const value = (item as Record<string, unknown>).content;
    return Array.isArray(value) ? value : [];
  });
  const textPart = content.find((part) => part && typeof part === 'object' && (part as Record<string, unknown>).type === 'output_text');
  return textPart && typeof (textPart as Record<string, unknown>).text === 'string'
    ? (textPart as Record<string, unknown>).text as string
    : '';
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return jsonError('Распознавание ИИ ещё не настроено. Сохраните файл — его можно будет распознать после настройки.', 503);

  const body = await request.json().catch(() => null);
  if (!body?.reportId || body?.consent !== true) {
    return jsonError('Для распознавания нужно выбрать файл и подтвердить передачу его в ИИ.', 400);
  }

  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return jsonError('Сессия истекла. Войдите заново.', 401);

  const { data: settings, error: settingsError } = await supabase
    .from('user_settings')
    .select('value')
    .eq('key', 'ai.hidden_modules')
    .maybeSingle();
  if (settingsError) return jsonError('Не удалось проверить настройку доступа ИИ.', 500);
  if (Array.isArray(settings?.value) && settings.value.includes('health')) {
    return jsonError('Доступ ИИ к здоровью выключен в настройках.', 403);
  }

  const { data: report, error: reportError } = await supabase
    .from('lab_reports')
    .select('id, title, collected_on, file_path, file_name, file_mime_type')
    .eq('id', body.reportId)
    .single();
  if (reportError || !report?.file_path) return jsonError('Файл анализа не найден.', 404);

  const { data: file, error: fileError } = await supabase.storage.from('lab-reports').download(report.file_path);
  if (fileError || !file) return jsonError('Не удалось прочитать приватный файл.', 422);
  if (file.size > MAX_FILE_BYTES) return jsonError('Файл больше 10 МБ и не может быть отправлен на распознавание.', 413);

  const base64 = Buffer.from(await file.arrayBuffer()).toString('base64');
  const schema = {
    type: 'object',
    additionalProperties: false,
    required: ['summary', 'results'],
    properties: {
      summary: { type: 'string' },
      results: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['marker', 'value_text', 'numeric_value', 'unit', 'reference_range', 'status'],
          properties: {
            marker: { type: 'string' },
            value_text: { type: 'string' },
            numeric_value: { type: ['number', 'null'] },
            unit: { type: ['string', 'null'] },
            reference_range: { type: ['string', 'null'] },
            status: { type: 'string', enum: ['normal', 'low', 'high', 'unknown'] },
          },
        },
      },
    },
  };
  const prompt = [
    'Extract laboratory values exactly as written in this personal medical report.',
    'Return Russian text. Do not diagnose, prescribe treatment, estimate risk, or infer missing reference ranges.',
    'Set status to low/high only when the report explicitly flags it or its stated reference range makes the comparison unambiguous; otherwise use unknown.',
    'summary must be a neutral one-sentence description of what was found, not medical advice.',
  ].join(' ');

  const openAiResponse = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.OPENAI_LAB_MODEL || 'gpt-5-mini',
      input: [{
        role: 'user',
        content: [
          { type: 'input_text', text: prompt },
          {
            type: 'input_file',
            filename: report.file_name || 'lab-report',
            file_data: `data:${report.file_mime_type || file.type || 'application/octet-stream'};base64,${base64}`,
          },
        ],
      }],
      text: { format: { type: 'json_schema', name: 'lab_extraction', strict: true, schema } },
    }),
  });

  if (!openAiResponse.ok) {
    console.error('OpenAI lab extraction failed:', openAiResponse.status);
    return jsonError('ИИ не смог распознать файл. Попробуйте ещё раз или внесите показатели вручную.', 502);
  }

  const response = await openAiResponse.json();
  try {
    const draft = normalizeLabDraft(JSON.parse(extractOutputText(response)));
    return NextResponse.json({ draft });
  } catch {
    return jsonError('ИИ вернул неполный результат. Исходный файл сохранён — можно внести данные вручную.', 502);
  }
}
