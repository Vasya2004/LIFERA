import AiAccessSettings from "@/components/AiAccessSettings";
import SidebarOrderSettings from "@/components/SidebarOrderSettings";

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-xl px-4 pb-10 pt-8">
      <h1 className="mb-6 text-[28px] font-medium leading-tight tracking-tight">Настройки</h1>

      <AiAccessSettings />
      <SidebarOrderSettings />
    </div>
  );
}
