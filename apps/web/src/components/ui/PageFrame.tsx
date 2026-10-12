"use client";

import { usePathname } from "next/navigation";
import { PAGE_MAX_WIDTH, PAGE_PADDING, managesOwnFrame, pageWidthFor } from "@/lib/page-layout";

/** Единый контейнер страницы: ширина по разделу, одинаковые отступы везде. */
export default function PageFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (managesOwnFrame(pathname)) return <>{children}</>;
  return <div className={`mx-auto w-full ${PAGE_MAX_WIDTH[pageWidthFor(pathname)]} ${PAGE_PADDING}`}>{children}</div>;
}
