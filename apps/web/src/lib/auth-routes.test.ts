import { describe, expect, it } from "vitest";
import { isAuthRoute, isProtectedRoute, redirectPath } from "./auth-routes";

describe("маршруты авторизации", () => {
  it("защищает корни приложения и вложенные страницы", () => {
    expect(isProtectedRoute("/character")).toBe(true);
    expect(isProtectedRoute("/achievements")).toBe(true);
    expect(isProtectedRoute("/dashboard")).toBe(true);
    expect(isProtectedRoute("/areas/123")).toBe(true);
    expect(isProtectedRoute("/vaultera/movies")).toBe(true);
    expect(isProtectedRoute("/wishlist")).toBe(true);
    expect(isProtectedRoute("/settings/profile")).toBe(true);
  });

  it("не принимает похожий префикс за защищённый сегмент", () => {
    expect(isProtectedRoute("/dashboard-preview")).toBe(false);
    expect(isProtectedRoute("/settings-old")).toBe(false);
    expect(isAuthRoute("/login-help")).toBe(false);
  });

  it("отправляет гостя со страницы приложения на вход", () => {
    expect(redirectPath("/health", false)).toBe("/login");
    expect(redirectPath("/goals/active", false)).toBe("/login");
  });

  it("отправляет вошедшего пользователя со входа на «Главную»", () => {
    expect(redirectPath("/login", true)).toBe("/dashboard");
    expect(redirectPath("/forgot-password", true)).toBe("/dashboard");
  });

  it("страница нового пароля требует сессию из письма: гостя отправляет на вход", () => {
    expect(isProtectedRoute("/reset-password")).toBe(true);
    expect(redirectPath("/reset-password", false)).toBe("/login");
    expect(redirectPath("/reset-password", true)).toBeNull();
  });

  it("не перенаправляет допустимые публичные и внутренние страницы", () => {
    expect(redirectPath("/", false)).toBeNull();
    expect(redirectPath("/login", false)).toBeNull();
    expect(redirectPath("/dashboard", true)).toBeNull();
  });
});
