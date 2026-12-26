export const metadata = { title: "Privacy | LIFERA" };

export default function PrivacyPage() {
  return <main className="mx-auto max-w-2xl px-6 py-12 space-y-6">
    <h1 className="text-3xl font-semibold">Конфиденциальность LIFERA</h1>
    <section className="space-y-2"><h2 className="text-xl font-medium">Данные WHOOP</h2><p>LIFERA — личный сервис управления жизнью. При подключении WHOOP сервис запрашивает разрешение на чтение профиля, измерений тела, циклов, восстановления, сна и тренировок для отображения истории здоровья.</p></section>
    <section className="space-y-2"><h2 className="text-xl font-medium">Хранение и доступ</h2><p>Полученные записи хранятся в базе LIFERA и доступны владельцу аккаунта. Токены подключения хранятся на сервере в зашифрованном виде. Сервис размещён на Vercel и использует Supabase для хранения данных. Данные интеграции используются для синхронизации и отображения показателей здоровья.</p></section>
    <section className="space-y-2"><h2 className="text-xl font-medium">Управление подключением</h2><p>В настройках LIFERA можно отключить WHOOP и отозвать доступ. После отключения новые данные перестают поступать. Уже импортированная история остаётся в аккаунте. За помощью с удалением истории и другими вопросами можно обратиться к владельцу проекта по контактному адресу <a className="underline" href="mailto:vasya13nom@gmail.com">vasya13nom@gmail.com</a>.</p></section>
  </main>;
}
