export const MIN_PASSWORD_LENGTH = 8;

/** Что не так с новым паролем (текст для человека) или null, если всё хорошо. */
export function passwordProblem(password: string, repeat: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `Пароль должен быть не короче ${MIN_PASSWORD_LENGTH} знаков.`;
  if (password !== repeat) return "Пароли не совпадают.";
  return null;
}
