import AiAccessSettings from "@/components/AiAccessSettings";
import HomeThemeSettings from "@/components/HomeThemeSettings";
import SidebarOrderSettings from "@/components/SidebarOrderSettings";
import PageHeader from "@/components/ui/PageHeader";

export default function SettingsPage() {
  return (
    <div className="max-w-xl">
      <PageHeader title="Настройки" />

      <div className="flex flex-col gap-6">
        <HomeThemeSettings />
        <AiAccessSettings />
        <SidebarOrderSettings />
      </div>
    </div>
  );
}
