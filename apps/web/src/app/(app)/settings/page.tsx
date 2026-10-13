import AiAccessSettings from "@/components/AiAccessSettings";
import HomeThemeSettings from "@/components/HomeThemeSettings";
import SidebarOrderSettings from "@/components/SidebarOrderSettings";

export default function SettingsPage() {
  return (
    <div>
      <header className="mb-6">
        <h1 className="text-[28px] font-medium leading-tight tracking-tight sm:text-[32px]">Настройки</h1>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <HomeThemeSettings />
          <SidebarOrderSettings />
        </div>
        <AiAccessSettings />
      </div>
    </div>
  );
}
