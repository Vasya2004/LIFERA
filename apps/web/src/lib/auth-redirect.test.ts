import { describe, expect, it } from "vitest";
import { safeNext } from "./auth-redirect";

describe("переход после ссылки из письма", () => {
  it("пускает только на страницу нового пароля", () => {
    expect(safeNext("/reset-password")).toBe("/reset-password");
  });

  it("чужие и внешние адреса заменяет на главную", () => {
    expect(safeNext("https://evil.example")).toBe("/dashboard");
    expect(safeNext("//evil.example")).toBe("/dashboard");
    expect(safeNext("/settings")).toBe("/dashboard");
    expect(safeNext(null)).toBe("/dashboard");
  });
});

describe('OAuth login redirect', () => {
  it('allows only the exact local consent route', async () => {
    const { safeLoginNext } = await import('./auth-redirect');
    expect(safeLoginNext('/oauth/consent?authorization_id=abc-123')).toBe('/oauth/consent?authorization_id=abc-123');
    expect(safeLoginNext('//evil.example/oauth/consent?authorization_id=x')).toBe('/dashboard');
    expect(safeLoginNext('/oauth/consent?authorization_id=x&redirect=https://evil.example')).toBe('/dashboard');
    expect(safeLoginNext('/oauth/consent?authorization_id=x#fragment')).toBe('/dashboard');
    expect(safeLoginNext('/oauth/consent?authorization_id=x&authorization_id=y')).toBe('/dashboard');
  });
});
