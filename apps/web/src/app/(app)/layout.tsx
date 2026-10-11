import { createClient } from "@/lib/supabase/server";
import MobileNav from "@/components/MobileNav";
import QuickAdd from "@/components/QuickAdd";
import Sidebar from "@/components/Sidebar";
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

  // На телефоне боковая панель скрыта: вместо неё нижняя панель и кнопка быстрой записи.
  // h-dvh: высота по видимой области, чтобы нижняя панель не пряталась под панелью адреса в Safari.
  return (
    <div className="flex h-dvh gap-1.5 overflow-hidden bg-neutral-100 md:p-1.5 dark:bg-black">
      <div className="hidden h-full md:flex">
        <Sidebar lifeAreas={lifeAreas ?? []} sectionOrder={orderSetting?.value} />
      </div>
      <main className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-white pb-[calc(4rem+env(safe-area-inset-bottom))] md:rounded-2xl md:pb-0">
        {children}
      </main>
      <MobileNav sectionOrder={orderSetting?.value} />
      <QuickAdd />
    </div>
  );
}
