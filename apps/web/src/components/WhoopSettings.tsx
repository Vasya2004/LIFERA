import Link from "next/link";
import { Activity } from "lucide-react";
import { BUTTON, BUTTON_SIZE, CARD } from "@/components/ui/styles";
import { configured } from "@/lib/whoop/api";
import { createClient } from "@/lib/supabase/server";

const NOTICES: Record<string, string> = { connected: "WHOOP подключён. Началась загрузка истории.", denied: "Подключение не подтверждено. Попробуйте снова.", failed: "Не удалось подключить WHOOP. Попробуйте снова.", syncing: "Синхронизация запущена. Обновите страницу для проверки.", disconnected: "WHOOP отключён.", busy: "Синхронизация уже выполняется. Повторите позже." };

export default async function WhoopSettings({ notice }: { notice?: string }) {
  const client = await createClient();
  const { data: status, error } = await client.rpc("lifera_whoop_status");
  return <section className={`${CARD} h-rise p-5`}>
    <h2 className="mb-1 flex items-center gap-2.5 text-[13px] font-medium"><span className="h-tile"><Activity size={17} strokeWidth={1.8} /></span>WHOOP</h2>
    <p className="h-sub mb-4 text-sm">Recovery, Strain, сон, тренировки и измерения WHOOP через официальное подключение.</p>
    {notice && Object.hasOwn(NOTICES, notice) && <p className="h-sub mb-3 text-xs" role="status">{NOTICES[notice]}</p>}
    {error || !configured() ? <p className="h-sub text-xs">Подключение WHOOP ещё недоступно.</p> : status?.connected ? <>
      <div className="flex flex-wrap gap-2">
        <form action="/api/health/whoop/sync" method="post"><button className={`${BUTTON.primary} ${BUTTON_SIZE.sm}`}>Синхронизировать</button></form>
        <Link href="/health/whoop" className={`${BUTTON.secondary} ${BUTTON_SIZE.sm}`}>Все данные</Link>
        <form action="/api/health/whoop/disconnect" method="post"><button className={`${BUTTON.ghost} ${BUTTON_SIZE.sm}`}>Отключить</button></form>
      </div>
      <p className="h-sub mt-3 text-xs">{status.last_error || (status.last_sync_at ? `Последняя синхронизация ${new Date(status.last_sync_at).toLocaleString("ru-RU")}` : "Ожидается первая синхронизация")}. {status.history_completed ? "История загружена." : "История загружается."}</p>
    </> : <form action="/api/health/whoop/connect" method="post"><button className={`${BUTTON.primary} ${BUTTON_SIZE.sm}`}>Подключить WHOOP</button></form>}
  </section>;
}
