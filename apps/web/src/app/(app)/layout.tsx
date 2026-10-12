import { createClient } from "@/lib/supabase/server";
import MobileNav from "@/components/MobileNav";
import QuickAdd from "@/components/QuickAdd";
import Sidebar from "@/components/Sidebar";
import SectionTabs from "@/components/SectionTabs";
import PageFrame from "@/components/ui/PageFrame";
import { characterName } from "@/lib/character";
import { SIDEBAR_ORDER_KEY } from "@/lib/sidebar-order";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: lifeAreas } = await supabase
    .from("life_areas")
    .select("id, name")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  const { data: orderSetting } = await supabase
    .from("user_settings")
    .select("value")
    .eq("key", SIDEBAR_ORDER_KEY)
    .maybeSingle();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = user
    ? await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle()
    : { data: null };
  const userName = user ? characterName(profile?.display_name, user.email) : null;

  // На телефоне боковая панель скрыта: вместо неё нижняя панель и кнопка быстрой записи.
  // h-dvh: высота по видимой области, чтобы нижняя панель не пряталась под панелью адреса в Safari.
  return (
    <div className="flex h-dvh gap-2.5 overflow-hidden bg-[#e4e5e8] md:p-2.5">
      <div className="hidden h-full md:flex">
        <Sidebar sectionOrder={orderSetting?.value} userName={userName} />
      </div>
      <main className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-white pb-[calc(4rem+env(safe-area-inset-bottom))] md:rounded-[1.75rem] md:pb-0">
        <SectionTabs lifeAreas={lifeAreas ?? []} />
        <PageFrame>{children}</PageFrame>
      </main>
      <MobileNav sectionOrder={orderSetting?.value} />
      <QuickAdd />
    </div>
  );
}
