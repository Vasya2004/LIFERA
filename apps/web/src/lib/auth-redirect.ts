/** Куда можно вести после входа по ссылке из письма. Любой другой адрес заменяется на «Главную». */
const ALLOWED_NEXT = new Set(["/reset-password"]);

export function safeNext(next: string | null | undefined): string {
  return next && ALLOWED_NEXT.has(next) ? next : "/dashboard";
}

/** Only the OAuth consent route may be resumed after password login. */
export function safeLoginNext(next: string | null | undefined): string {
  if (!next) return '/dashboard';
  try {
    const url = new URL(next, 'https://lifera.invalid');
    if (url.origin !== 'https://lifera.invalid' || url.pathname !== '/oauth/consent' || url.hash) return '/dashboard';
    const entries = [...url.searchParams.entries()];
    if (entries.length !== 1 || entries[0][0] !== 'authorization_id' || !/^[a-zA-Z0-9_-]{1,200}$/.test(entries[0][1])) return '/dashboard';
    return `/oauth/consent?${url.searchParams.toString()}`;
  } catch { return '/dashboard'; }
}
