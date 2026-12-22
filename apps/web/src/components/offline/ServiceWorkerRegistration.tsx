"use client";

import { useEffect } from "react";

export default function ServiceWorkerRegistration({ userId }: { userId: string | null }) {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js").then(async (registration) => {
      await navigator.serviceWorker.ready;
      (registration.active ?? navigator.serviceWorker.controller)?.postMessage({ type: "SET_USER", userId, currentUrl: window.location.href });
    }).catch((error) => console.warn("Service worker registration failed", error));
  }, [userId]);
  return null;
}
