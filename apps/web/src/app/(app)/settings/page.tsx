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
          <SoundSettings />
          <SidebarOrderSettings />
        </div>
        <AiAccessSettings />
      </div>
    </div>
  );
}
