"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  CalendarRange,
  Dumbbell,
  GraduationCap,
  HeartPulse,
  Home,
  LayoutGrid,
  Library,
  ListChecks,
  Moon,
  Play,
  Search,
  Settings,
  Sparkles,
  Target,
  Trophy,
  Utensils,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { overlayRoot } from "@/components/ui/Modal";
import { createClient } from "@/lib/supabase/client";
import {
  MIN_SEARCH_LENGTH,
  PALETTE_ENTRIES,
  SEARCHABLE_MODULES,
  filterEntries,
  isPaletteHotkey,
  moduleLabel,
  safeLikeTerm,
  timelineHref,
  type PaletteEntry,
  type TimelineRow,
} from "@/lib/palette";

const ENTRY_ICONS: Record<string, LucideIcon> = {
  "add-meal": Utensils,
  "add-workout": Dumbbell,
  "add-sleep": Moon,
  "add-practice": Play,
  "go-home": Home,
  "go-review": CalendarRange,
  "go-habits": ListChecks,
  "go-health": HeartPulse,
  "go-goals": Target,
  "go-achievements": Trophy,
  "go-skills": GraduationCap,
  "go-vaultera": Sparkles,
  "go-capital": Wallet,
  "go-archive": Library,
  "go-areas": LayoutGrid,
  "go-settings": Settings,
};

const MODULE_ICONS: Record<string, LucideIcon> = {
  health: HeartPulse,
  goals: Target,
  skills: GraduationCap,
  vaultera: Sparkles,
  doit: ListChecks,
};

type Row =
  | { key: string; type: "entry"; entry: PaletteEntry }
  | { key: string; type: "record"; record: TimelineRow; href: string };

const GROUP_TITLES = { record: "Записи", add: "Добавить", go: "Перейти" } as const;

function formatDay(day: string | null): string {
  return day ? new Date(`${day}T00:00:00`).toLocaleDateString("ru-RU", { day: "numeric", month: "long" }) : "";
}

/** Быстрый поиск и команды: ⌘K или Ctrl+K на любой странице. */
export default function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [records, setRecords] = useState<TimelineRow[]>([]);
  const requestId = useRef(0);
  const itemRefs = useRef<Map<string, HTMLElement>>(new Map());

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActive(0);
    setRecords([]);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isPaletteHotkey(e)) return;
      e.preventDefault();
      setOpen((value) => {
        if (value) {
          setQuery("");
          setActive(0);
          setRecords([]);
        }
        return !value;
      });
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("lifera:palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("lifera:palette", onOpen);
    };
  }, []);

  const term = safeLikeTerm(query);
  const searching = term.length >= MIN_SEARCH_LENGTH;

  // Записи из данных: после паузы в наборе, устаревшие ответы отбрасываются
  useEffect(() => {
    if (!open || !searching) return;
    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      const pattern = `%${term}%`;
      const { data } = await createClient()
        .from("life_timeline")
        .select("id, module, kind, title, occurred_on, note, source_table")
        .or(`title.ilike."${pattern}",note.ilike."${pattern}"`)
        .in("module", [...SEARCHABLE_MODULES])
        .order("occurred_on", { ascending: false })
        .limit(8);
      if (id === requestId.current) setRecords((data ?? []) as TimelineRow[]);
    }, 200);
    return () => clearTimeout(timer);
  }, [open, searching, term]);

  const entries = filterEntries(PALETTE_ENTRIES, query);
  const recordRows: Row[] = searching
    ? records.flatMap((record) => {
        const href = timelineHref(record);
        return href ? [{ key: `r-${record.id}`, type: "record" as const, record, href }] : [];
      })
    : [];
  const rows: Row[] = [...recordRows, ...entries.map((entry) => ({ key: entry.id, type: "entry" as const, entry }))];
  const current = Math.min(active, Math.max(rows.length - 1, 0));

  useEffect(() => {
    const row = rows[current];
    if (open && row) itemRefs.current.get(row.key)?.scrollIntoView({ block: "nearest" });
  });

  function run(row: Row | undefined) {
    if (!row) return;
    close();
    if (row.type === "record") {
      router.push(row.href);
    } else if (row.entry.action.type === "go") {
      router.push(row.entry.action.href);
    } else {
      window.dispatchEvent(new CustomEvent("lifera:quick-add", { detail: { quick: row.entry.action.quick } }));
    }
  }

  function onInputKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive(rows.length === 0 ? 0 : (current + 1) % rows.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive(rows.length === 0 ? 0 : (current - 1 + rows.length) % rows.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(rows[current]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  }

  if (!open) return null;

  let lastGroup: string | null = null;
  const dialog = (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-black/45 p-4 pt-[12vh] backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="Быстрый поиск" className="h-modal w-full max-w-xl overflow-hidden rounded-3xl">
        <div className="flex items-center gap-3 border-b border-[var(--h-border)] px-4 py-3.5">
          <Search size={18} className="h-sub shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKey}
            placeholder="Куда перейти, что добавить или найти…"
            aria-label="Поиск"
            aria-controls="palette-list"
            className="w-full !border-0 !bg-transparent text-[15px] outline-none"
          />
          <kbd className="h-chip shrink-0 px-2 py-0.5 text-[10px]">Esc</kbd>
        </div>

        <ul id="palette-list" role="listbox" className="max-h-[22rem] overflow-y-auto p-2">
          {rows.length === 0 && <li className="h-sub px-3 py-6 text-center text-sm">Ничего не найдено</li>}
          {rows.map((row, index) => {
            const group = row.type === "record" ? "record" : row.entry.group;
            const showTitle = group !== lastGroup;
            lastGroup = group;
            const isActive = index === current;
            const Icon = row.type === "record" ? (MODULE_ICONS[row.record.module] ?? Search) : (ENTRY_ICONS[row.entry.id] ?? Search);
            const label = row.type === "record" ? row.record.title || row.record.note || "Запись" : row.entry.label;
            const hint = row.type === "record" ? `${moduleLabel(row.record.module)}${row.record.occurred_on ? ` · ${formatDay(row.record.occurred_on)}` : ""}` : null;
            return (
              <li key={row.key} role="presentation">
                {showTitle && <p className="h-sub px-3 pb-1 pt-3 text-[10px] font-medium uppercase tracking-[0.08em]">{GROUP_TITLES[group]}</p>}
                <button
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  ref={(node) => {
                    if (node) itemRefs.current.set(row.key, node);
                    else itemRefs.current.delete(row.key);
                  }}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => run(row)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-2.5 py-2 text-left text-sm transition-colors ${
                    isActive ? "border-[var(--h-border)] bg-[var(--h-chip)]" : "border-transparent"
                  }`}
                >
                  <span className="h-tile shrink-0">
                    <Icon size={16} strokeWidth={1.8} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{label}</span>
                    {hint && <span className="h-sub block truncate text-xs">{hint}</span>}
                  </span>
                  {isActive && <kbd className="h-chip shrink-0 px-2 py-0.5 text-[10px]">↵</kbd>}
                </button>
              </li>
            );
          })}
        </ul>

        <div className="h-sub flex flex-wrap gap-x-4 gap-y-1 border-t border-[var(--h-border)] px-4 py-2.5 text-[11px]">
          <span>↑ ↓ выбрать</span>
          <span>↵ открыть</span>
          <span>Esc закрыть</span>
          {searching && <span className="ml-auto">ищет по здоровью, целям, навыкам, впечатлениям и привычкам</span>}
        </div>
      </div>
    </div>
  );

  const root = overlayRoot();
  return root ? createPortal(dialog, root) : dialog;
}
