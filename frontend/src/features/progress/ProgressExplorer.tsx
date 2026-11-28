import { t } from "@/lib/i18n";
import { useState } from "react";
import { useApp } from "@/api/AppContext";
import { useDebounce } from "@/hooks/useDebounce";
import { useQuery } from "@/hooks/useQuery";
import { Section } from "@/components/ui/section";
import { Button } from "@/components/ui/button";
import type { Progress } from "@/types/osrs";
import { number } from "@/lib/format";
import { cachedProgress } from "./cache";
import { ProgressResults } from "./ProgressResults";
const quick = [
  ["inProgress", "quests", "in_progress"],
  ["pendingQuests", "quests", "incomplete"],
  ["completedQuests", "quests", "completed"],
  ["pendingDiaries", "diaries", "incomplete"],
] as const;
export function ProgressExplorer() {
  const { language, status, connected } = useApp();
  const [search, setSearch] = useState(""),
    [category, setCategory] = useState("all"),
    [filter, setFilter] = useState("all");
  const q = useDebounce(search.trim());
  const active = !!q || category !== "all" || filter !== "all";
  const result = useQuery<Progress>(
    active
      ? `/api/progress?q=${encodeURIComponent(q)}&category=${category}&status=${filter}`
      : null,
  );
  const fallback = result.error
    ? cachedProgress(status?.quests, q, category, filter)
    : null;
  const data = result.data || fallback;
  const summary = connected && status?.quests.ok ? status.quests : null;
  return (
    <Section title={t(language, "questsAndAchievements")} icon="quests" collapsible open>
      <label className="sr-only" htmlFor="progress-search">
        {t(language, "progressSearch")}
      </label>
      <input
        id="progress-search"
        type="search"
        maxLength={100}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t(language, "progressPlaceholder")}
      />
      <div className="quick-filters">
        {quick.map(([label, cat, state]) => (
          <Button
            variant="outline"
            size="sm"
            key={label}
            data-progress-cat={cat}
            data-progress-status={state}
            onClick={() => {
              setCategory(cat);
              setFilter(state);
            }}
          >
            {t(language, label)}
          </Button>
        ))}
      </div>
      <div className="filter-row">
        <select
          id="progress-category"
          aria-label={t(language, "progressCategory")}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="all">{t(language, "all")}</option>
          <option value="quests">{t(language, "quests")}</option>
          <option value="diaries">{t(language, "diaries")}</option>
          <option value="combat_achievements">{t(language, "combatAchievements")}</option>
        </select>
        <select
          id="progress-status"
          aria-label={t(language, "progressStatus")}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">{t(language, "allStates")}</option>
          <option value="in_progress">{t(language, "inProgress")}</option>
          <option value="incomplete">{t(language, "pendingPlural")}</option>
          <option value="completed">{t(language, "completedPlural")}</option>
        </select>
      </div>
      <div id="progress-results" role="status" className="result-stack">
        {!active ? (
          <p className="muted">
            {t(language, "progressPrompt")}
          </p>
        ) : result.loading ? (
          <p>{t(language, "progressLoading")}</p>
        ) : data ? (
          <ProgressResults data={data} />
        ) : result.error ? (
          <p>{result.error}</p>
        ) : null}
      </div>
      <div id="quest-progress" className="summary-line">
        {summary
          ? t(language, "questCounts", {
              finished: number(summary.finished_count),
              active: number(summary.in_progress_count),
              pending: number(summary.not_started_count),
            })
          : t(language, "progressUnavailable")}
      </div>
      <Section title={t(language, "achievementDiaries")} icon="diaries" collapsible>
        <div id="diary-progress" className="tier-grid">
          {Object.entries(summary?.achievementDiaries || {}).map(
            ([region, diary]) => (
              <p className="data-row" key={region}>
                <span>{region}</span>
                <b>
                  {Object.values(diary.tiers || {}).filter(Boolean).length}/
                  {Object.keys(diary.tiers || {}).length}
                </b>
              </p>
            ),
          )}
        </div>
      </Section>
      <Section title={t(language, "combatAchievements")} icon="combat" collapsible>
        <div id="combat-progress" className="tier-grid">
          {Object.entries(summary?.combatAchievements?.tiers || {}).map(
            ([tier, counts]) => (
              <p className="data-row" key={tier}>
                {tier}
                <b>
                  {number(counts.completed)} / {number(counts.total)}
                </b>
              </p>
            ),
          )}
        </div>
      </Section>
    </Section>
  );
}
