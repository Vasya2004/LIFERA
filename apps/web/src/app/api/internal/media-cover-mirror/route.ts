import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { CoverDownloadError, downloadExternalCover } from '@/lib/media-cover-mirror';
import { createAdminClient } from '@/lib/supabase/admin';

export const runtime = 'nodejs';
export const maxDuration = 60;

const JOB_BATCH_SIZE = 3;
const MAX_ATTEMPTS = 3;

type MirrorJob = {
  id: string;
  media_entry_id: string;
  user_id: string;
  source_url: string;
  attempts: number;
};

function hasValidCronSecret(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!secret || !token) return false;
  const expected = Buffer.from(secret);
  const received = Buffer.from(token);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

function retryAt(attempts: number): string {
  const seconds = Math.min(30 * 2 ** Math.max(0, attempts - 1), 15 * 60);
  return new Date(Date.now() + seconds * 1000).toISOString();
}

function safeErrorMessage(error: unknown): string {
  if (error instanceof CoverDownloadError) return error.message;
  console.error('Media cover mirror failed:', error);
  return 'Не удалось сохранить обложку. Попробуйте другую ссылку.';
}

async function markJobFailure(admin: ReturnType<typeof createAdminClient>, job: MirrorJob, message: string) {
  const finalAttempt = job.attempts >= MAX_ATTEMPTS;
  const { error } = await admin
    .from('media_cover_mirror_jobs')
    .update({
      status: finalAttempt ? 'failed' : 'pending',
      last_error: message,
      locked_at: null,
      next_attempt_at: finalAttempt ? new Date().toISOString() : retryAt(job.attempts),
    })
    .eq('id', job.id);
  if (error) console.error('Could not mark failed cover mirror job:', error);

  if (finalAttempt) {
    const { error: entryError } = await admin
      .from('media_entries')
      .update({ cover_status: 'failed', cover_error: message })
      .eq('id', job.media_entry_id)
      .eq('user_id', job.user_id)
      .eq('cover_url', job.source_url);
    if (entryError) console.error('Could not mark media entry cover as failed:', entryError);
  }
}

async function cancelStaleJob(admin: ReturnType<typeof createAdminClient>, jobId: string) {
  const { error } = await admin
    .from('media_cover_mirror_jobs')
    .update({ status: 'cancelled', locked_at: null, last_error: 'Источник обложки был заменён.' })
    .eq('id', jobId);
  if (error) console.error('Could not cancel stale cover mirror job:', error);
}

async function processJob(admin: ReturnType<typeof createAdminClient>, job: MirrorJob): Promise<'completed' | 'cancelled' | 'failed'> {
  const { data: entry, error: entryError } = await admin
    .from('media_entries')
    .select('id, user_id, cover_url, cover_source_url')
    .eq('id', job.media_entry_id)
    .eq('user_id', job.user_id)
    .maybeSingle();

  if (entryError) throw entryError;
  if (!entry || entry.cover_url !== job.source_url || entry.cover_source_url !== job.source_url) {
    await cancelStaleJob(admin, job.id);
    return 'cancelled';
  }

  try {
    const cover = await downloadExternalCover(job.source_url);
    const storagePath = `${job.user_id}/covers/${job.media_entry_id}/${crypto.randomUUID()}.${cover.extension}`;
    const { error: uploadError } = await admin.storage.from('media').upload(storagePath, cover.bytes, {
      cacheControl: '31536000',
      contentType: cover.contentType,
      upsert: false,
    });
    if (uploadError) throw uploadError;

    const { data: updated, error: updateError } = await admin
      .from('media_entries')
      .update({ cover_url: `media:${storagePath}`, cover_status: 'ready', cover_error: null })
      .eq('id', job.media_entry_id)
      .eq('user_id', job.user_id)
      .eq('cover_url', job.source_url)
      .select('id')
      .maybeSingle();

    if (updateError) throw updateError;
    if (!updated) {
      await admin.storage.from('media').remove([storagePath]);
      await cancelStaleJob(admin, job.id);
      return 'cancelled';
    }

    const { error: completeError } = await admin
      .from('media_cover_mirror_jobs')
      .update({ status: 'completed', storage_path: storagePath, locked_at: null, last_error: null })
      .eq('id', job.id);
    if (completeError) throw completeError;
    return 'completed';
  } catch (error) {
    await markJobFailure(admin, job, safeErrorMessage(error));
    return 'failed';
  }
}

export async function GET(request: Request) {
  if (!hasValidCronSecret(request)) return NextResponse.json({ error: 'Не авторизовано.' }, { status: 401 });

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc('lifera_claim_media_cover_mirror_jobs', { p_limit: JOB_BATCH_SIZE });
    if (error) throw error;

    const jobs = (data ?? []) as MirrorJob[];
    const outcomes = await Promise.all(jobs.map((job) => processJob(admin, job)));
    return NextResponse.json({ claimed: jobs.length, completed: outcomes.filter((outcome) => outcome === 'completed').length, outcomes });
  } catch (error) {
    console.error('Media cover mirror cron failed:', error);
    return NextResponse.json({ error: 'Не удалось обработать очередь обложек.' }, { status: 500 });
  }
}
