import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createItem } from "../actions";

export default async function AreaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: area } = await supabase
    .from("life_areas")
    .select("id, name")
    .eq("id", id)
    .single();

  if (!area) notFound();

  const { data: items } = await supabase
    .from("items")
    .select("id, title, status")
    .eq("life_area_id", id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  const createItemForArea = createItem.bind(null, id);

  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <Link href="/areas" className="text-sm underline">
        ← Все области
      </Link>
      <h1 className="mb-6 mt-2 text-2xl font-semibold">{area.name}</h1>

      <form action={createItemForArea} className="mb-8 flex gap-2">
        <input
          type="text"
          name="title"
          placeholder="Новая запись"
          required
          className="flex-1 rounded border px-3 py-2"
        />
        <button type="submit" className="rounded bg-black px-3 py-2 text-white">
          Добавить
        </button>
      </form>

      {!items || items.length === 0 ? (
        <p className="text-sm text-neutral-500">Записей пока нет.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between rounded border px-3 py-2"
            >
              <span>{item.title}</span>
              <span className="text-xs text-neutral-500">{item.status}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
