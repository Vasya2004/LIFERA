import type { MetadataRoute } from "next";

// Делает сайт устанавливаемым на телефон («На экран Домой»). Офлайн-режима нет: приложению нужна сеть.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LIFERA",
    short_name: "LIFERA",
    description: "Личная система управления жизнью",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    lang: "ru",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
