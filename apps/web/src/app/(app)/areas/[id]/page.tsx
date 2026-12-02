import Link from "next/link";
import { notFound } from "next/navigation";
import { ListChecks, Plus } from "lucide-react";
import { BUTTON, BUTTON_SIZE, INPUT_CLASS } from "@/components/ui/styles";
import { createClient } from "@/lib/supabase/server";
import { createCustomField, createItem, deleteCustomField } from "../actions";

type CustomField = {
  id: string;
  name: string;
  type: "text" | "number" | "date" | "select" | "checkbox";
  options: string[] | null;
};

const FIELD_TYPE_LABELS: Record<CustomField["type"], string> = {
  text: "текст",
  number: "число",
  date: "дата",
  select: "выбор из списка",
  checkbox: "чекбокс",
};

function renderFieldInput(field: CustomField) {
  const name = `field_${field.id}`;
  switch (field.type) {
    case "number":
      return <input type="number" name={name} className="rounded-xl border border-[var(--h-border)] bg-[var(--h-chip)] px-3 py-2 text-sm" />;
    case "date":
      return <input type="date" name={name} className="rounded-xl border border-[var(--h-border)] bg-[var(--h-chip)] px-3 py-2 text-sm" />;
    case "checkbox":
      return <input type="checkbox" name={name} className="h-4 w-4 accent-[var(--h-accent)]" />;
    case "select":
      return (
        <select name={name} className="rounded-xl border border-[var(--h-border)] bg-[var(--h-chip)] px-3 py-2 text-sm">
          <option value="">—</option>
          {(field.options ?? []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      );
    default:
      return <input type="text" name={name} className="rounded-xl border border-[var(--h-border)] bg-[var(--h-chip)] px-3 py-2 text-sm" />;
  }
}

function formatFieldValue(type: CustomField["type"], value: unknown) {
  if (value === null || value === undefined) return null;
  if (type === "checkbox") return value ? "да" : "нет";
  return String(value);
}

export default async function AreaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [areaResult, fieldsResult, itemsResult] = await Promise.all([
    supabase.from("life_areas").select("id, name").eq("id", id).single(),
    supabase
      .from("custom_fields")
      .select("id, name, type, options")
      .eq("life_area_id", id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("items")
      .select("id, title, status, item_field_values(field_id, value)")
      .eq("life_area_id", id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);
  const { data: area } = areaResult;

  if (!area) notFound();

  const { data: fields } = fieldsResult;
  const customFields = (fields ?? []) as CustomField[];
  const { data: items } = itemsResult;

  const createItemForArea = createItem.bind(null, id);
  const createCustomFieldForArea = createCustomField.bind(null, id);

  return (
    <div>
      <Link href="/areas" className="h-sub mb-4 inline-block text-sm transition-colors hover:text-[var(--h-text)]">
        ← Все области
      </Link>
      <h1 className="mb-6 text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">{area.name}</h1>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="h-glass p-4">
          <h2 className="mb-3 flex items-center gap-2.5 text-[13px] font-medium">
            <span className="h-tile">
              <ListChecks size={17} strokeWidth={1.8} />
            </span>
            Свои поля
          </h2>
          {customFields.length > 0 && (
            <ul className="mb-4">
              {customFields.map((field) => (
                <li key={field.id} className="flex items-center justify-between border-t border-[var(--h-border)] py-2 text-sm first:border-t-0">
                  <span>
                    {field.name} <span className="h-sub">({FIELD_TYPE_LABELS[field.type]})</span>
                  </span>
                  <form action={deleteCustomField.bind(null, id, field.id)}>
                    <button type="submit" className="text-xs text-[var(--h-danger)] hover:underline">
                      Удалить
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <form action={createCustomFieldForArea} className="flex flex-wrap gap-2">
            <input type="text" name="name" placeholder="Название поля" required className="min-w-0 flex-1 rounded-xl border border-[var(--h-border)] bg-[var(--h-chip)] px-3 py-2 text-sm" />
            <select name="type" className="rounded-xl border border-[var(--h-border)] bg-[var(--h-chip)] px-3 py-2 text-sm">
              <option value="text">Текст</option>
              <option value="number">Число</option>
              <option value="date">Дата</option>
              <option value="select">Выбор из списка</option>
              <option value="checkbox">Чекбокс</option>
            </select>
            <input
              type="text"
              name="options"
              placeholder="Варианты через запятую (для «Выбор из списка»)"
              className="min-w-[240px] flex-1 rounded-xl border border-[var(--h-border)] bg-[var(--h-chip)] px-3 py-2 text-sm"
            />
            <button type="submit" className={`${BUTTON.primary} ${BUTTON_SIZE.sm}`}>
              Добавить поле
            </button>
          </form>
        </section>

        <form action={createItemForArea} className="h-glass flex flex-col gap-2 p-4">
          <h2 className="mb-1 flex items-center gap-2.5 text-[13px] font-medium">
            <span className="h-tile">
              <Plus size={17} strokeWidth={1.8} />
            </span>
            Новая запись
          </h2>
          <input type="text" name="title" placeholder="Название записи" required className={INPUT_CLASS} />
          {customFields.map((field) => (
            <label key={field.id} className="flex flex-col gap-1 text-sm">
              <span className="h-sub text-xs">{field.name}</span>
              {renderFieldInput(field)}
            </label>
          ))}
          <button type="submit" className={`${BUTTON.primary} ${BUTTON_SIZE.sm} mt-1 self-start`}>
            Добавить
          </button>
        </form>
      </div>

      {!items || items.length === 0 ? (
        <p className="h-sub mt-6 text-sm">Записей пока нет.</p>
      ) : (
        <ul className="mt-4 grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,18rem),1fr))]">
          {items.map((item) => (
            <li key={item.id} className="h-glass h-rise p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{item.title}</span>
                <span className="h-chip px-2.5 py-0.5 text-[11px] text-[var(--h-sub)]">{item.status}</span>
              </div>
              {customFields.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {customFields.map((field) => {
                    const fieldValue = item.item_field_values?.find(
                      (v: { field_id: string; value: unknown }) => v.field_id === field.id
                    );
                    const formatted = fieldValue ? formatFieldValue(field.type, fieldValue.value) : null;
                    if (formatted === null) return null;
                    return (
                      <span key={field.id} className="h-chip px-2.5 py-0.5 text-[11px] text-[var(--h-sub)]">
                        {field.name}: {formatted}
                      </span>
                    );
                  })}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
