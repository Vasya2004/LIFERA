/** Куда можно вести после входа по ссылке из письма. Любой другой адрес заменяется на «Главную». */
const ALLOWED_NEXT = new Set(["/reset-password"]);

export function safeNext(next: string | null | undefined): string {
  return next && ALLOWED_NEXT.has(next) ? next : "/dashboard";
}
