import { t } from "@/lib/i18n";
import { useState } from "react";
import { useApp } from "@/api/AppContext";
import { Section } from "@/components/ui/section";
const OSRS_SKILL_ORDER = [
  "attack", "hitpoints", "mining",
  "strength", "agility", "smithing",
  "defence", "herblore", "fishing",
  "ranged", "thieving", "cooking",
  "prayer", "crafting", "firemaking",
  "magic", "fletching", "woodcutting",
  "runecraft", "slayer", "farming",
  "construction", "hunter", "sailing",
] as const;

function normalizeSkill(name: string) {
  const key = name.toLowerCase().replace(/[^a-z]/g, "");
  return ({ runecrafting: "runecraft", defense: "defence", hitpoint: "hitpoints" } as Record<string, string>)[key] ?? key;
}
function skillRank(name: string) {
  const rank = OSRS_SKILL_ORDER.indexOf(normalizeSkill(name) as typeof OSRS_SKILL_ORDER[number]);
  return rank < 0 ? OSRS_SKILL_ORDER.length : rank;
}

export function SkillsGrid() {
  const { language, status, connected } = useApp();
  const [filter, set] = useState("");
  const skills = connected && status?.stats.ok ? status.stats.skills || {} : {};
  return (
    <Section title={t(language, "skills")} icon="stats" collapsible open>
      <input
        aria-label={t(language, "filterSkills")}
        placeholder={t(language, "skillPlaceholder")}
        value={filter}
        onChange={(e) => set(e.target.value)}
      />
      <div id="skills" className="skills-grid">
        {Object.entries(skills)
          .sort(([a], [b]) => skillRank(a) - skillRank(b))
          .filter(([name]) => name.toLowerCase().includes(filter.toLowerCase()))
          .map(([name, value]) => {
            const level = typeof value === "number" ? value : value.level;
            const skill = normalizeSkill(name);
            return (
              <div
                key={name}
                data-skill={skill}
                className={`skill ${typeof level === "number" && level >= 99 ? "skill-max" : ""}`}
              >
                <span>{name.replaceAll("_", " ")}</span>
                <b>{level ?? "—"}</b>
              </div>
            );
          })}
        {!Object.keys(skills).length && (
          <p className="muted">{t(language, "noSkills")}</p>
        )}
      </div>
    </Section>
  );
}
