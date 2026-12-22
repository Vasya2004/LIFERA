import { createClient } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import MobileNav from "@/components/MobileNav";
import QuickAdd from "@/components/QuickAdd";
import Sidebar from "@/components/Sidebar";
import SectionTabs from "@/components/SectionTabs";
import PageFrame from "@/components/ui/PageFrame";
import { OfflineProvider } from "@/components/offline/OfflineProvider";
import ServiceWorkerRegistration from "@/components/offline/ServiceWorkerRegistration";
import { characterName } from "@/lib/character";
import { SIDEBAR_ORDER_KEY } from "@/lib/sidebar-order";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const [lifeAreasResult, orderSettingResult, claimsResult] = await Promise.all([
    supabase
      .from("life_areas")
      .select("id, name")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("user_settings")
      .select("value")
      .eq("key", SIDEBAR_ORDER_KEY)
      .maybeSingle(),
    supabase.auth.getClaims(),
  ]);
  const { data: lifeAreas } = lifeAreasResult;
  const { data: orderSetting } = orderSettingResult;
  const claims = claimsResult.data?.claims;
  const userId = claims?.sub;
  const userEmail = typeof claims?.email === "string" ? claims.email : undefined;
  const { data: profile } = userId
    ? await supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle()
    : { data: null };
  const userName = userId ? characterName(profile?.display_name, userEmail) : null;

  // На телефоне боковая панель скрыта: вместо неё нижняя панель и кнопка быстрой записи.
  // h-dvh: высота по видимой области, чтобы нижняя панель не пряталась под панелью адреса в Safari.
  return (
    <OfflineProvider userId={userId ?? null}>
      <ServiceWorkerRegistration userId={userId ?? null} />
      <AppShell
        sidebar={<Sidebar sectionOrder={orderSetting?.value} userName={userName} />}
        tabs={<SectionTabs lifeAreas={lifeAreas ?? []} />}
        mobile={
          <>
            <MobileNav sectionOrder={orderSetting?.value} />
            <QuickAdd />
          </>
        }
      >
        <PageFrame>{children}</PageFrame>
      </AppShell>
    </OfflineProvider>
  );
}
