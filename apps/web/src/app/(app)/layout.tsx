import { createClient } from "@/lib/supabase/server";
import MobileNav from "@/components/MobileNav";
import QuickAdd from "@/components/QuickAdd";
import Sidebar from "@/components/Sidebar";
import TopBar from "@/components/TopBar";
import { AI_HIDDEN_KEY, TOGGLEABLE_MODULES, closedModules } from "@/lib/ai-access";
import { characterName } from "@/lib/character";
import { SIDEBAR_ORDER_KEY } from "@/lib/sidebar-order";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: lifeAreas } = await supabase
    .from("life_areas")
    .select("id, name")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  const { data: settings } = await supabase
    .from("user_settings")
    .select("key, value")
    .in("key", [SIDEBAR_ORDER_KEY, AI_HIDDEN_KEY]);
  const orderSetting = settings?.find((row) => row.key === SIDEBAR_ORDER_KEY);
  const aiSetting = settings?.find((row) => row.key === AI_HIDDEN_KEY);
  const aiOpenBlocks = TOGGLEABLE_MODULES.length - closedModules(aiSetting?.value).length;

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
    <div
      className="flex h-dvh gap-2.5 overflow-hidden bg-[#e4e5e8] md:p-2.5"
      style={{ "--nav-accent": "#1f5bff" } as React.CSSProperties}
    >
      <div className="hidden h-full md:flex">
        <Sidebar sectionOrder={orderSetting?.value} userName={userName} aiOpenBlocks={aiOpenBlocks} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div className="hidden md:block">
          <TopBar userName={userName} userEmail={user?.email ?? null} lifeAreas={lifeAreas ?? []} />
        </div>
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-white pb-[calc(4rem+env(safe-area-inset-bottom))] md:rounded-[1.75rem] md:pb-0">
          {children}
        </main>
      </div>
      <MobileNav sectionOrder={orderSetting?.value} />
      <QuickAdd />
    </div>
  );
}
