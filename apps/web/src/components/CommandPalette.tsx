"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  CalendarRange,
  Dumbbell,
  GraduationCap,
  Gift,
  HeartPulse,
  Home,
  LayoutGrid,
  Library,
  ListChecks,
  LoaderCircle,
  Moon,
  NotebookPen,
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
  "add-journal": NotebookPen,
  "add-metric": HeartPulse,
  "add-habit": ListChecks,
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
  "go-wishlist": Gift,
  "go-capital": Wallet,
  "go-journal": NotebookPen,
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
  journal: NotebookPen,
  wishlist: Gift,
};

type Row =
  | { key: string; type: "entry"; entry: PaletteEntry }
  | { key: string; type: "record"; record: TimelineRow; href: string };

const GROUP_TITLES = { record: "Записи", add: "Добавить", go: "Перейти" } as const;
type SearchState = "idle" | "loading" | "success" | "error";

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
  const [searchState, setSearchState] = useState<SearchState>("idle");
  const [searchError, setSearchError] = useState("");
  const [retry, setRetry] = useState(0);
  const requestId = useRef(0);
  const itemRefs = useRef<Map<string, HTMLElement>>(new Map());
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const openRef = useRef(false);

  const close = useCallback(() => {
    openRef.current = false;
    requestId.current += 1;
    setOpen(false);
    setQuery("");
    setActive(0);
    setRecords([]);
    setSearchState("idle");
    setSearchError("");
    window.requestAnimationFrame(() => previousFocus.current?.focus());
  }, []);

  const show = useCallback(() => {
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    openRef.current = true;
    setOpen(true);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && openRef.current) {
        e.preventDefault();
        close();
        return;
      }
      if (!isPaletteHotkey(e)) return;
      e.preventDefault();
      if (openRef.current) close();
      else show();
    };
    const onOpen = () => show();
    window.addEventListener("keydown", onKey);
    window.addEventListener("lifera:palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("lifera:palette", onOpen);
    };
  }, [close, show]);

  const term = safeLikeTerm(query);
  const searching = term.length >= MIN_SEARCH_LENGTH;

  // Записи из данных: после паузы в наборе, устаревшие ответы отбрасываются
  useEffect(() => {
    const id = ++requestId.current;
    if (!open || !searching) return;
    const timer = setTimeout(async () => {
      if (id !== requestId.current) return;
      setRecords([]);
      setSearchState("loading");
      setSearchError("");
      const pattern = `%${term}%`;
      try {
        const { data, error } = await createClient()
          .from("life_timeline")
          .select("id, module, kind, title, occurred_on, note, source_table")
          .or(`title.ilike."${pattern}",note.ilike."${pattern}"`)
          .in("module", [...SEARCHABLE_MODULES])
          .order("occurred_on", { ascending: false })
          .limit(8);
        if (error) throw error;
        if (id === requestId.current) {
          setRecords((data ?? []) as TimelineRow[]);
          setSearchState("success");
        }
      } catch (error) {
        console.error("Palette search failed:", error);
        if (id === requestId.current) {
          setRecords([]);
          setSearchState("error");
          setSearchError("Не удалось найти записи. Проверьте соединение и повторите.");
        }
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [open, retry, searching, term]);

  const entries = filterEntries(PALETTE_ENTRIES, query);
  const recordRows: Row[] = searching
    ? records.flatMap((record) => {
        const href = timelineHref(record);
        return href ? [{ key: `r-${record.id}`, type: "record" as const, record, href }] : [];
      })
    : [];
  const rows: Row[] = [...recordRows, ...entries.map((entry) => ({ key: entry.id, type: "entry" as const, entry }))];
  const current = Math.min(active, Math.max(rows.length - 1, 0));
  const activeKey = rows[current]?.key;

  useEffect(() => {
    if (open && activeKey) itemRefs.current.get(activeKey)?.scrollIntoView({ block: "nearest" });
  }, [activeKey, open]);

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

  function keepFocusInside(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Tab" || !dialogRef.current) return;
    const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>('input:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])')];
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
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
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Быстрый поиск"
        onKeyDown={keepFocusInside}
        className="h-modal w-full max-w-xl overflow-hidden rounded-3xl"
      >
        <div className="flex items-center gap-3 border-b border-[var(--h-border)] px-4 py-3.5">
          <Search size={18} className="h-sub shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
              setRecords([]);
              setSearchState("idle");
              setSearchError("");
            }}
            onKeyDown={onInputKey}
            placeholder="Куда перейти, что добавить или найти…"
            aria-label="Поиск"
            aria-controls="palette-list"
            className="w-full !border-0 !bg-transparent text-[15px] outline-none"
          />
          <kbd className="h-chip shrink-0 px-2 py-0.5 text-[10px]">Esc</kbd>
        </div>

        <ul id="palette-list" role="listbox" aria-busy={searchState === "loading"} className="max-h-[22rem] overflow-y-auto p-2">
          {searchState === "loading" && rows.length === 0 && (
            <li className="h-sub flex items-center justify-center gap-2 px-3 py-6 text-sm" role="status">
              <LoaderCircle size={16} className="animate-spin" /> Ищем записи…
            </li>
          )}
          {searchState === "error" && (
            <li className="mx-1 my-2 rounded-xl border border-[var(--h-danger)]/25 bg-[var(--h-danger)]/5 px-3 py-3 text-sm" role="alert">
              <p className="text-[var(--h-danger)]">{searchError}</p>
              <button type="button" className="mt-2 text-xs font-medium underline underline-offset-4" onClick={() => setRetry((value) => value + 1)}>
                Повторить
              </button>
            </li>
          )}
          {rows.length === 0 && searchState !== "loading" && searchState !== "error" && (
            <li className="h-sub px-3 py-6 text-center text-sm">Ничего не найдено</li>
          )}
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
          {searching && <span className="ml-auto">{searchState === "loading" ? "ищем…" : "поиск по записям"}</span>}
        </div>
      </div>
    </div>
  );

  const root = overlayRoot();
  return root ? createPortal(dialog, root) : dialog;
}
