"use client";

import { useEffect, useState } from "react";
import { Copy, RefreshCw } from "lucide-react";
import { BUTTON, BUTTON_SIZE, INPUT_CLASS } from "@/components/ui/styles";
import { connectSyntropy, disconnectSyntropy, getSyntropyStatus, type SyntropyStatus } from "@/app/(app)/settings/actions";

export default function SyntropyConnectionSettings() {
  const [status, setStatus] = useState<SyntropyStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [url, setUrl] = useState("");

  useEffect(() => {
    let active = true;
    getSyntropyStatus().then((result) => {
      if (!active) return;
      setUrl(new URL("/api/health/syntropy", window.location.origin).href);
      setStatus(result);
      setLoading(false);
    }).catch(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  async function refresh() {
    const result = await getSyntropyStatus();
    setStatus(result);
    if (!result) setError("Не удалось получить состояние подключения");
  }

  async function connect() {
    if (status?.connected && !window.confirm("Создать новый ключ? Текущий ключ Syntropy перестанет работать.")) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { token: nextToken, error: resultError } = await connectSyntropy(Intl.DateTimeFormat().resolvedOptions().timeZone);
      if (!nextToken) throw new Error(resultError ?? "Не удалось создать ключ");
      setToken(nextToken);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось подключить Syntropy");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (!(await disconnectSyntropy()).ok) throw new Error("Не удалось отключить Syntropy");
      setToken("");
      await refresh();
      setMessage("Подключение отключено. Данные здоровья сохранены.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось отключить Syntropy");
    } finally {
      setBusy(false);
    }
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Скопировано");
    } catch {
      setMessage("Выделите значение в поле и скопируйте вручную.");
    }
  }

  return (
    <div className="space-y-3">
      <p className="h-sub text-sm">
        Автоматическая выгрузка данных Apple Health через бесплатное приложение{" "}
        <a className="underline underline-offset-2" href="https://apps.apple.com/app/id6817550646" target="_blank" rel="noreferrer">Syntropy</a>.
      </p>
      {loading ? (
        <p className="h-sub text-xs">Проверяю подключение…</p>
      ) : status === null ? (
        <p className="h-sub text-xs">Подключение Syntropy пока недоступно.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={`${BUTTON.primary} ${BUTTON_SIZE.sm}`} disabled={busy} onClick={connect}>
              {status.connected ? "Новый ключ" : "Подключить Syntropy"}
            </button>
            {status.connected && (
              <>
                <button type="button" className={`${BUTTON.secondary} ${BUTTON_SIZE.sm}`} onClick={() => { setError(""); void refresh().catch(() => setError("Не удалось обновить статус")); }} disabled={busy}>
                  <RefreshCw size={14} /> Статус
                </button>
                <button type="button" className={`${BUTTON.ghost} ${BUTTON_SIZE.sm}`} disabled={busy} onClick={disconnect}>Отключить</button>
              </>
            )}
          </div>
          {status.connected && (
            <p className="h-sub text-xs" aria-live="polite">
              {status.last_sync_at
                ? `Последняя синхронизация ${new Date(status.last_sync_at).toLocaleString("ru-RU")}, показателей ${status.metrics ?? 0}, тренировок ${status.workouts ?? 0}`
                : "Ключ создан, ожидается первая выгрузка."}
            </p>
          )}
          {token && (
            <div className="space-y-2 border-t border-[var(--h-border)] pt-3">
              <p className="h-sub text-xs">В Syntropy настройте REST API, метод POST, формат JSON, группировку Day и полный период последних нескольких дней.</p>
              {[[ "Адрес", url], ["Authorization", `Bearer ${token}`]].map(([label, value]) => (
                <label key={label} className="block space-y-1">
                  <span className="h-sub text-xs">{label}</span>
                  <span className="flex gap-2">
                    <input className={`${INPUT_CLASS} min-w-0 flex-1 text-xs`} value={value} readOnly onFocus={(event) => event.target.select()} />
                    <button type="button" aria-label={`Скопировать ${label}`} className={`${BUTTON.secondary} ${BUTTON_SIZE.sm}`} onClick={() => copy(value)}><Copy size={14} /></button>
                  </span>
                </label>
              ))}
              <p className="h-sub text-xs">Ключ отображается один раз. Сохраните его в приложении перед уходом со страницы.</p>
            </div>
          )}
        </>
      )}
      {message && <p className="h-sub text-xs" role="status">{message}</p>}
      {error && <p className="text-xs text-[var(--h-danger)]" role="alert">{error}</p>}
    </div>
  );
}
