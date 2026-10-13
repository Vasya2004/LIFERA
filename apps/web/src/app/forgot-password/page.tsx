"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/auth/auth-shell";

export default function ForgotPasswordPage() {
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setLoading(false);
    // Не выдаём, есть ли такая почта: ответ один и тот же. Показываем только сбои сервиса.
    if (error && error.status !== 400 && error.status !== 422) {
      setError("Не удалось отправить письмо. Попробуйте ещё раз чуть позже.");
      return;
    }
    setSent(true);
  }

  return (
    <AuthShell mode="forgot">
      {sent ? (
        <p className="auth-alert-info" role="status">
          Если такая почта есть в системе, мы отправили на неё письмо со ссылкой для нового пароля. Проверьте также «Спам».
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="auth-form">
          <label className="auth-field">
            <span className="auth-field-label">Email</span>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="auth-field-input"
            />
          </label>

          {error && (
            <p className="auth-alert-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="auth-submit">
            <span className="auth-submit-inner">
              {loading ? <span aria-hidden className="auth-spinner" /> : null}
              <span>{loading ? "Отправляем…" : "Отправить ссылку"}</span>
            </span>
          </button>
        </form>
      )}

      <p className="auth-footer-link">
        <Link href="/login">Вернуться ко входу</Link>
      </p>
    </AuthShell>
  );
}
