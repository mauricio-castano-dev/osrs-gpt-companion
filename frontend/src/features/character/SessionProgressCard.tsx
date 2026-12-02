import { useEffect, useRef, useState } from "react";
import { useApp } from "@/api/AppContext";
import { api, errorText } from "@/api/client";
import { Button } from "@/components/ui/button";
import { GameIcon } from "@/components/ui/game-icon";
import { t } from "@/lib/i18n";
import type { SessionProgress } from "@/types/osrs";

export function SessionProgressCard() {
  const { language, status } = useApp();
  const [progress, setProgress] = useState<SessionProgress | null>(null);
  const [error, setError] = useState("");
  const [resetting, setResetting] = useState(false);
  const request = useRef<AbortController | null>(null);
  const stateFile = status?.state_file;
  const updated = status?.lastUpdated;
  const format = new Intl.NumberFormat(language);
  const signed = new Intl.NumberFormat(language, { signDisplay: "exceptZero" });

  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    api<SessionProgress>("/api/session", undefined, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setProgress(value);
          setError("");
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(errorText(err));
      });
    return () => controller.abort();
  }, [stateFile, updated]);

  async function reset() {
    request.current?.abort();
    setResetting(true);
    setError("");
    try {
      const value = await api<SessionProgress>("/api/session/reset", {});
      request.current?.abort();
      setProgress(value);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setResetting(false);
    }
  }

  const session = progress?.available && (!stateFile || progress.state_file === stateFile)
    ? progress : null;
  const elapsed = session?.elapsed_seconds ?? 0;
  const duration = [Math.floor(elapsed / 3600), Math.floor(elapsed / 60) % 60, elapsed % 60]
    .map((part) => String(part).padStart(2, "0")).join(":");

  return (
    <details open className="section-box">
      <summary className="section-title">
        <GameIcon name="stats" />
        {t(language, "sessionProgress")}
      </summary>
      <div id="session-progress">
        {error && <p role="status">{error}</p>}
        {session ? (
          <>
            <dl className="session-grid">
              {([
                ["sessionElapsed", duration],
                ["sessionXp", signed.format(session.total_xp_gained)],
                ["sessionXpHour", format.format(session.xp_per_hour)],
                ["sessionLevels", signed.format(session.levels_gained)],
                ["sessionGp", session.gp_delta === null ? "—" : signed.format(session.gp_delta)],
                ["sessionQp", signed.format(session.quest_points_gained)],
              ] as const).map(([key, value]) => (
                <div className="session-pill" key={key}>
                  <dt>{t(language, key)}</dt><dd>{value}</dd>
                </div>
              ))}
            </dl>
            {session.skill_deltas.length > 0 && (
              <div className="session-deltas">
                <h3>{t(language, "sessionSkillsHeading")}</h3>
                <ul>
                  {session.skill_deltas.map((skill) => (
                    <li key={skill.skill}>
                      <strong>{skill.skill}</strong>{" "}
                      {signed.format(skill.xp_gained)} XP · {format.format(skill.xp_per_hour)} XP/h
                      {skill.level_delta > 0 && ` · ${signed.format(skill.level_delta)} ${t(language, "sessionLevels")}`}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {session.kill_deltas.length > 0 && (
              <div className="session-deltas">
                <h3>{t(language, "sessionKillsHeading")}</h3>
                <ul>
                  {session.kill_deltas.map((kill) => (
                    <li key={kill.boss}>
                      <strong>{kill.boss}</strong>{" "}
                      {signed.format(kill.gained)} KC ({format.format(kill.current)})
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!session.skill_deltas.length && !session.kill_deltas.length &&
              !session.gp_delta && !session.quest_points_gained && (
                <p className="muted">{t(language, "sessionNoChanges")}</p>
              )}
            <Button id="session-reset-btn" size="sm" variant="outline" disabled={resetting} onClick={() => void reset()}>
              {t(language, "sessionReset")}
            </Button>
          </>
        ) : <p className="muted">{t(language, "sessionUnavailable")}</p>}
      </div>
    </details>
  );
}
