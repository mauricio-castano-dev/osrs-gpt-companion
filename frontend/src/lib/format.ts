import { t, type Language } from "@/lib/i18n";

export const number = (n: unknown) =>
  typeof n === "number" && Number.isFinite(n)
    ? new Intl.NumberFormat("es-CO").format(n)
    : "—";
export function relative(stamp?: string, language: Language = "es") {
  const ms = Date.parse(stamp || "");
  if (!Number.isFinite(ms)) return t(language, "noDate");
  const s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  const time = s < 60
    ? `${s} s`
    : s < 3600
      ? `${Math.floor(s / 60)} min`
      : s < 86400
      ? `${Math.floor(s / 3600)} h`
      : `${Math.floor(s / 86400)} d`;
  return t(language, "ago", { time });
}
export function countdown(stamp?: string, state?: string, now = Date.now(), language: Language = "es") {
  const ms = Date.parse(stamp || "");
  if (!Number.isFinite(ms) || state === "DEAD") return "";
  if (["HARVESTABLE", "READY", "COMPLETE"].includes(state || "") || ms <= now)
    return t(language, "ready");
  const s = Math.ceil((ms - now) / 1000);
  const time = s < 60
    ? `${s} s`
    : s < 3600
      ? `${Math.floor(s / 60)} min ${s % 60} s`
      : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
  return t(language, "readyIn", { time });
}
export const questStatus = (s?: string) =>
  ({
    finished: "completed",
    completed: "completed",
    in_progress: "in_progress",
    not_started: "incomplete",
    incomplete: "incomplete",
  })[s?.toLowerCase() || ""] || "unknown";
