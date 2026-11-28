import { t, type TranslationKey } from "@/lib/i18n";
import { useApp } from "@/api/AppContext";
import { Section } from "@/components/ui/section";
import type { Daily } from "@/types/osrs";
import { number } from "@/lib/format";
const names: Record<string, TranslationKey> = {
  herbBoxes: "herbBoxes",
  battlestaves: "battlestaves",
  sand: "sand",
  pureEssence: "pureEssence",
  bonemeal: "bonemeal",
  dynamite: "dynamite",
  ogreArrows: "ogreArrows",
  bowstrings: "bowstrings",
  randomRunes: "randomRunes",
};
export function DailiesCard() {
  const { language, status, connected } = useApp();
  const data = connected && status?.stats.ok ? status.stats.dailies || {} : {};
  const entries = Object.entries(data).filter(
    (entry): entry is [string, Daily] =>
      typeof entry[1] === "object" &&
      entry[1] !== null &&
      (entry[1] as Daily).unlocked === true,
  );
  return (
    <Section title={t(language, "dailies")} icon="diaries" collapsible open>
      <div id="dailies">
        {entries.map(([name, daily]) => (
          <article
            className={`activity ${daily.claimed === false ? "ready" : "growing"}`}
            key={name}
          >
            <strong>{Object.hasOwn(names, name) ? t(language, names[name]) : name}</strong>
            <small>
              {daily.claimed === false
                ? t(language, "dailyPending")
                : daily.claimed === true
                  ? t(language, "claimed")
                  : t(language, "noState")}
              {typeof daily.claimedCount === "number" &&
              typeof daily.max === "number"
                ? ` · ${number(daily.claimedCount)} / ${number(daily.max)}`
                : ""}
            </small>
          </article>
        ))}
        {!entries.length && (
          <p className="muted">{t(language, "noDailies")}</p>
        )}
      </div>
    </Section>
  );
}
