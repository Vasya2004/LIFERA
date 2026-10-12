import { createClient } from "@/lib/supabase/server";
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

  return (
    <div className="flex h-screen gap-2.5 overflow-hidden bg-[radial-gradient(circle_at_top_left,#ffffff_0,#f4f5f7_34%,#eceef2_100%)] p-2.5">
      <Sidebar lifeAreas={lifeAreas ?? []} sectionOrder={orderSetting?.value} />
      <main className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden rounded-[1.75rem] border border-white/80 bg-white shadow-[0_18px_60px_rgba(24,24,27,0.08)]">{children}</main>
    </div>
  );
}
