// Мост к приложению для iPhone (оболочка с WKWebView). В обычном браузере ничего не делает.

type HapticKind = "light" | "medium" | "success" | "warning";

type NativeWindow = Window & { webkit?: { messageHandlers?: { haptic?: { postMessage: (kind: string) => void } } } };

/** Лёгкая вибрация: отметка привычки, успех, предупреждение. */
export function haptic(kind: HapticKind = "light"): void {
  if (typeof window === "undefined") return;
  try {
    (window as NativeWindow).webkit?.messageHandlers?.haptic?.postMessage(kind);
  } catch {
    /* вне приложения вибрации нет */
  }
}
