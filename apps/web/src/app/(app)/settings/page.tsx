import AiAccessSettings from "@/components/AiAccessSettings";
import HomeThemeSettings from "@/components/HomeThemeSettings";
import ProfileSettings from "@/components/ProfileSettings";
import SidebarOrderSettings from "@/components/SidebarOrderSettings";
import SoundSettings from "@/components/SoundSettings";
import WhoopSettings from "@/components/WhoopSettings";
import AppleHealthSettings from "@/components/AppleHealthSettings";
import LogoutForm from "@/components/offline/LogoutForm";
import { characterName } from "@/lib/character";
import { createClient } from "@/lib/supabase/server";
import { LogOut } from "lucide-react";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ whoop?: string }> }) {
  const { whoop } = await searchParams;
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const userId = claims?.sub;
  const userEmail = typeof claims?.email === "string" ? claims.email : null;
  const { data: profile } = userId
    ? await supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle()
    : { data: null };

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Настройки</h1>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <ProfileSettings initialName={characterName(profile?.display_name, userEmail ?? undefined)} email={userEmail} />
          <HomeThemeSettings />
          <AppleHealthSettings />
          <WhoopSettings notice={whoop} />
          <SoundSettings />
          <SidebarOrderSettings />
        </div>
        <div className="flex flex-col gap-4">
          <AiAccessSettings />
          <section className="h-glass p-5 sm:p-6" aria-labelledby="account-actions-title">
            <h2 id="account-actions-title" className="text-lg font-medium">Аккаунт</h2>
            <p className="h-sub mt-1 text-sm">Завершить текущий сеанс LIFERA на этом устройстве.</p>
            <LogoutForm>
              <button
                type="submit"
                className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-[var(--h-border)] bg-[var(--h-chip)] px-4 py-2.5 text-sm font-medium text-[var(--h-danger)] transition-[background-color,transform] hover:bg-[var(--h-raise)] active:scale-[0.985]"
              >
                <LogOut size={17} aria-hidden="true" />
                Выйти из аккаунта
              </button>
            </LogoutForm>
          </section>
        </div>
      </div>
    </div>
  );
}
