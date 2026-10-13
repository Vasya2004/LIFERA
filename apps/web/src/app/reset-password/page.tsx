"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/auth/auth-shell";
import { passwordProblem } from "@/lib/password";

export default function ResetPasswordPage() {
  const router = useRouter();
  const supabase = createClient();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const problem = passwordProblem(password, repeat);
    if (problem) {
      setError(problem);
      return;
    }
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      setError("Не удалось сменить пароль. Откройте ссылку из письма ещё раз.");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <AuthShell mode="reset">
      <form onSubmit={handleSubmit} className="auth-form">
        <label className="auth-field">
          <span className="auth-field-label">Новый пароль</span>
          <input
            type="password"
            placeholder="Не короче 8 знаков"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="new-password"
            className="auth-field-input"
          />
        </label>

        <label className="auth-field">
          <span className="auth-field-label">Повторите пароль</span>
          <input
            type="password"
            placeholder="Ещё раз"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
            required
            autoComplete="new-password"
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
            <span>{loading ? "Сохраняем…" : "Сохранить пароль"}</span>
          </span>
        </button>
      </form>
    </AuthShell>
  );
}
