import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createLifeArea, signOut } from "./actions";

export default async function AreasPage() {
  const supabase = await createClient();
  const { data: areas } = await supabase
    .from("life_areas")
    .select("id, name")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  return (
    <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8 lg:py-11">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-400">Структура LIFERA</p>
          <h1 className="text-3xl font-semibold tracking-[-0.035em]">Мои области жизни</h1>
          <p className="mt-2 text-sm text-neutral-500">Создавайте собственные пространства для важных частей жизни.</p>
        </div>
        <form action={signOut}>
          <button type="submit" className="rounded-xl px-3 py-2 text-sm text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900">
            Выйти
          </button>
        </form>
      </div>

      <form action={createLifeArea} className="mb-8 flex gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-2 shadow-sm">
        <input
          type="text"
          name="name"
          placeholder="Новая область, например «Здоровье»"
          required
          className="min-w-0 flex-1 rounded-xl border-0 bg-transparent px-3 py-2.5 text-sm outline-none placeholder:text-neutral-400"
        />
        <button type="submit" className="rounded-xl bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-neutral-800">
          Добавить
        </button>
      </form>

      {!areas || areas.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-neutral-200 bg-neutral-50 px-6 py-14 text-center text-sm text-neutral-500">
          Областей пока нет — добавь свою первую выше.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {areas.map((area) => (
            <li key={area.id}>
              <Link
                href={`/areas/${area.id}`}
                className="group block rounded-2xl border border-neutral-200 bg-white px-5 py-5 font-medium shadow-sm transition hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-md"
              >
                {area.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
