import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useApp } from "@/api/AppContext";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { GameIcon } from "@/components/ui/game-icon";
import { t, type TranslationKey } from "@/lib/i18n";
import type { EvaluatedGoal, GoalRequirement, GoalsResponse } from "@/types/osrs";

const categoryLabels = {
  quest: "goalCatQuest",
  diary: "goalCatDiary",
  combat: "goalCatCombat",
  skill: "goalCatSkill",
} as const;

function requirementLabel(requirement: GoalRequirement) {
  switch (requirement.type) {
    case "skill": return `${requirement.skill} ${requirement.target}`;
    case "qp": return `${requirement.label} ${requirement.target}`;
    case "quest": return requirement.quest;
    case "diary": return `${requirement.region} (${requirement.tier})`;
  }
}

type GoalChange =
  | { kind: "preset"; preset_key: string }
  | { kind: "skill"; skill_name: string; target_level: number }
  | { id: number };

export function GoalsPlanner({ onAskRoute, refreshKey }: {
  onAskRoute: (prompt: string) => void;
  refreshKey?: number;
}) {
  const { language, status, connected, busy } = useApp();
  const [data, setData] = useState<GoalsResponse>();
  const [preset, setPreset] = useState("");
  const [skill, setSkill] = useState("");
  const [level, setLevel] = useState("");
  const [notice, setNotice] = useState<TranslationKey>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const activeRead = useRef<AbortController | null>(null);
  const activeWrite = useRef(false);
  const disabled = !connected || busy || saving;
  const targetLevel = Number(level);
  const validLevel = Number.isInteger(targetLevel) && targetLevel >= 2 && targetLevel <= 99;

  useEffect(() => {
    if (saving) return;
    const controller = new AbortController();
    activeRead.current = controller;
    void api<GoalsResponse>("/api/goals", undefined, controller.signal).then(
      (response) => {
        if (controller.signal.aborted) return;
        setData(response);
        setLoadFailed(false);
      },
      () => {
        if (!controller.signal.aborted) setLoadFailed(true);
      },
    );
    return () => controller.abort();
  }, [status?.lastUpdated, status?.state_file, saving, refreshKey]);

  async function changeGoal(change: GoalChange) {
    if (disabled || activeWrite.current) return;
    activeWrite.current = true;
    activeRead.current?.abort();
    setSaving(true);
    setNotice(undefined);
    try {
      const removing = "id" in change;
      const response = await api<GoalsResponse & { saved?: boolean; duplicate?: boolean }>(
        removing ? "/api/goals/delete" : "/api/goals", change,
      );
      setData(response);
      setNotice(removing ? "goalRemoved" : response.duplicate ? "goalDuplicate" : "goalAdded");
    } catch {
      setNotice("goalRequestError");
    } finally {
      activeWrite.current = false;
      setSaving(false);
    }
  }

  function askRoute(goal: EvaluatedGoal) {
    const requirements = goal.requirements.filter((requirement) => !requirement.met)
      .map(requirementLabel).join(", ");
    if (!data?.available) {
      onAskRoute(t(language, "goalRoutePromptUnavailable", { goal: goal.title }));
    } else {
      onAskRoute(t(language, goal.completed ? "goalRoutePromptDone" : "goalRoutePromptMissing", {
        goal: goal.title,
        requirements,
      }));
    }
  }

  function renderRequirements(requirements: GoalRequirement[]) {
    return (
      <ul className="goal-reqs">
        {requirements.map((requirement) => {
          const label = requirementLabel(requirement);
          const state = t(language, requirement.met ? "goalCompleted" : "goalMissingLabel");
          return (
            <li key={`${requirement.type}:${label}`} className={`req-chip ${requirement.met ? "req-met" : "req-missing"}`}>
              <span aria-hidden="true">{requirement.met ? "✓" : "○"}</span>
              <span className="sr-only">{state} </span>
              {label}
              {("current" in requirement && requirement.current !== null) && ` (${requirement.current}/${requirement.target})`}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <details className="feature-card" open>
      <summary className="section-title">
        <GameIcon name="quests" />
        <span>{t(language, "goalsPlanner")}</span>
        <ChevronDown aria-hidden="true" className="ml-auto size-4" />
      </summary>
      <div className="collapsible-body">
        <form id="goal-preset-form" className="goal-form-row" onSubmit={(event) => {
          event.preventDefault();
          if (preset) void changeGoal({ kind: "preset", preset_key: preset });
        }}>
          <label htmlFor="goal-preset-select">{t(language, "goalPresetLabel")}
            <select id="goal-preset-select" required value={preset} disabled={disabled} onChange={(event) => setPreset(event.target.value)}>
              <option value="" disabled>—</option>
              {data?.presets.map(({ key, title }) => <option key={key} value={key}>{title}</option>)}
            </select>
          </label>
          <Button id="goal-preset-add" type="submit" disabled={disabled || !preset}>{t(language, "goalPinButton")}</Button>
        </form>
        <form id="goal-skill-form" className="goal-form-row" onSubmit={(event) => {
          event.preventDefault();
          if (skill && validLevel) void changeGoal({ kind: "skill", skill_name: skill, target_level: targetLevel });
        }}>
          <label htmlFor="goal-skill-select">{t(language, "goalSkillLabel")}
            <select id="goal-skill-select" required value={skill} disabled={disabled} onChange={(event) => setSkill(event.target.value)}>
              <option value="" disabled>—</option>
              {data?.skills.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label htmlFor="goal-level-input">{t(language, "goalSkillLevel")}
            <input id="goal-level-input" type="number" min={2} max={99} step={1} required value={level} disabled={disabled} onChange={(event) => setLevel(event.target.value)} />
          </label>
          <Button id="goal-skill-add" type="submit" disabled={disabled || !skill || !validLevel}>{t(language, "goalAddButton")}</Button>
        </form>
        <p id="goals-notice" className="caption" role="status">
          {notice && t(language, notice)}
        </p>
        <div id="goals-list">
          {loadFailed && <p className="caption">{t(language, "goalRequestError")}</p>}
          {data && !data.available && <p className="caption">{t(language, "goalUnavailable")}</p>}
          {data?.goals.length === 0 && <p className="caption">{t(language, "goalNoGoals")}</p>}
          {data?.goals.map((goal) => {
            const missing = goal.requirements.filter((requirement) => !requirement.met);
            const summary = t(language, "goalMetSummary", { met: goal.met_count, total: goal.total_count });
            return (
              <article className={`goal-card${goal.completed ? " goal-card-complete" : ""}`} key={goal.id}>
                <header className="goal-head">
                  <h3>{goal.title}</h3>
                  <div className="goal-meta">
                    <span>{t(language, categoryLabels[goal.category])}</span>
                    <span>{goal.completed && `${t(language, "goalCompleted")} · `}{goal.progress_pct}%</span>
                  </div>
                </header>
                <progress className="goal-progress" value={goal.progress_pct} max={100} aria-label={`${goal.title} · ${summary}`} />
                <p className="caption">{summary}</p>
                {goal.requirements.length > 3 ? (
                  <>
                    {missing.length > 0 && renderRequirements(missing.slice(0, 3))}
                    <details>
                      <summary>{t(language, "goalDetails")}</summary>
                      {renderRequirements(goal.requirements)}
                    </details>
                  </>
                ) : renderRequirements(goal.requirements)}
                <div className="goal-actions">
                  <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => askRoute(goal)}>{t(language, "goalAskRoute")}</Button>
                  <Button type="button" size="sm" variant="ghost" disabled={disabled} onClick={() => void changeGoal({ id: goal.id })}>{t(language, "goalRemove")}</Button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </details>
  );
}
