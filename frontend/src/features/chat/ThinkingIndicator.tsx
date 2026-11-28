import { t } from "@/lib/i18n";
import { useApp } from "@/api/AppContext";
export function ThinkingIndicator() {
  const { language, status, busy } = useApp();
  return busy ? (
    <p role="status" className="thinking">
      {status?.active_tools?.length
        ? t(language, "consulting")
        : t(language, "thinking")}
    </p>
  ) : null;
}
