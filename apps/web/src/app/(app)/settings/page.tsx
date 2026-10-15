import AiAccessSettings from "@/components/AiAccessSettings";
import HomeThemeSettings from "@/components/HomeThemeSettings";
import ProfileSettings from "@/components/ProfileSettings";
import SidebarOrderSettings from "@/components/SidebarOrderSettings";
import SoundSettings from "@/components/SoundSettings";
import AppleHealthSettings from "@/components/AppleHealthSettings";
import { characterName } from "@/lib/character";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = user
    ? await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle()
    : { data: null };

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Настройки</h1>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <ProfileSettings initialName={characterName(profile?.display_name, user?.email)} email={user?.email ?? null} />
          <HomeThemeSettings />
          <AppleHealthSettings />
          <SoundSettings />
          <SidebarOrderSettings />
        </div>
        <AiAccessSettings />
      </div>
    </div>
  );
}
