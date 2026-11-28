import { t } from "@/lib/i18n";
import { useApp } from "@/api/AppContext";
import {
  MessagesSquare,
  UserRound,
  Compass,
  BookOpen,
  NotebookPen,
} from "lucide-react";
import type { Section } from "@/types/osrs";
const links = [
  ["chat", "Chat", MessagesSquare],
  ["state", "character", UserRound],
  ["gear", "progress", Compass],
  ["oracle", "oracle", BookOpen],
  ["memory", "notes", NotebookPen],
] as const;
export function BottomNav({
  active,
  navigate,
}: {
  active: Section;
  navigate: (section: Section) => void;
}) {
  const { language } = useApp();
  return (
    <nav className="bottom-nav" aria-label={t(language, "mainNavigation")}>
      {links.map(([section, label, Icon]) => (
        <button
          key={section}
          className={active === section ? "active" : ""}
          aria-current={active === section ? "page" : undefined}
          onClick={() => navigate(section)}
        >
          <Icon size={20} />
          <span>{label === "Chat" ? label : t(language, label)}</span>
        </button>
      ))}
    </nav>
  );
}
