"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "@/app/(app)/areas/actions";
import { clearOfflineUserAndCaches } from "@/lib/offline/idb";

export default function LogoutForm({ children }: { children: ReactNode }) {
  const router = useRouter();

  async function logout() {
    try {
      await clearOfflineUserAndCaches();
    } finally {
      await signOut();
      router.replace("/login");
      router.refresh();
    }
  }

  return <form action={logout}>{children}</form>;
}
