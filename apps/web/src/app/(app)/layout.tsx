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
  // These requests are independent. Keeping them sequential put two extra
  // network round trips before every cold route render in the iPhone WebView.
  const [lifeAreasResult, orderSettingResult, authResult] = await Promise.all([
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
    supabase.auth.getUser(),
  ]);
  const lifeAreas = lifeAreasResult.data;
  const orderSetting = orderSettingResult.data;
  const user = authResult.data.user;
  const { data: profile } = user
    ? await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle()
    : { data: null };
  const userName = user ? characterName(profile?.display_name, user.email) : null;

  // На телефоне боковая панель скрыта: вместо неё нижняя панель и кнопка быстрой записи.
  // h-dvh: высота по видимой области, чтобы нижняя панель не пряталась под панелью адреса в Safari.
  return (
    <OfflineProvider userId={user?.id ?? null}>
      <ServiceWorkerRegistration userId={user?.id ?? null} />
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
