import Link from "next/link";
import { LayoutGrid, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { areaCaption, areaCounts } from "@/lib/area-counts";
import { BUTTON, BUTTON_SIZE } from "@/components/ui/styles";
import { createLifeArea } from "./actions";

export default async function AreasPage() {
  const supabase = await createClient();
  const [{ data: areas }, { data: itemRows }, { data: fieldRows }] = await Promise.all([
    supabase.from("life_areas").select("id, name").order("sort_order", { ascending: true }).order("created_at", { ascending: true }),
    supabase.from("items").select("life_area_id"),
    supabase.from("custom_fields").select("life_area_id"),
  ]);
  const counts = areaCounts((areas ?? []).map((a) => a.id), itemRows ?? [], fieldRows ?? []);

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Области жизни</h1>
        <p className="h-sub mt-1 text-sm">Создавайте собственные пространства для важных частей жизни.</p>
      </header>

      <form action={createLifeArea} className="h-chip mb-6 !flex w-full items-center gap-2 !rounded-2xl p-1.5 pl-4 focus-within:border-[var(--h-accent)]">
        <Plus size={16} className="h-sub shrink-0" />
        <input
          type="text"
          name="name"
          placeholder="Новая область, например «Дом»"
          required
          className="min-w-0 flex-1 !border-0 !bg-transparent px-1 py-2 text-sm outline-none"
        />
        <button type="submit" className={`${BUTTON.primary} ${BUTTON_SIZE.sm}`}>
          Добавить
        </button>
      </form>

      {!areas || areas.length === 0 ? (
        <div className="h-glass p-8 text-center">
          <p className="h-sub text-sm">Областей пока нет. Добавьте свою первую выше.</p>
        </div>
      ) : (
        <ul className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,16rem),1fr))]">
          {areas.map((area) => (
            <li key={area.id}>
              <Link href={`/areas/${area.id}`} className="h-glass h-rise flex items-center gap-3 p-4 transition-transform duration-200 hover:-translate-y-0.5">
                <span className="h-tile shrink-0">
                  <LayoutGrid size={17} strokeWidth={1.8} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{area.name}</span>
                  <span className="h-sub block text-xs">{areaCaption(counts.get(area.id) ?? { items: 0, fields: 0 })}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
