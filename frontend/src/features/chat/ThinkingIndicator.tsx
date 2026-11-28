import { useApp } from "@/api/AppContext";
export function ThinkingIndicator() {
  const { status, busy } = useApp();
  return busy ? (
    <p role="status" className="thinking">
      {status?.active_tools?.length
        ? "Consultando tu personaje y la Wiki…"
        : "Preparando respuesta…"}
    </p>
  ) : null;
}
