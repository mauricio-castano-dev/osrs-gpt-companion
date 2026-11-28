import { t } from "@/lib/i18n";
import { useApp } from "@/api/AppContext";
import type { Progress } from "@/types/osrs";
import { number, questStatus, relative } from "@/lib/format";
export function ProgressResults({ data }: { data: Progress }) {
  const { language } = useApp();
  const diaries = Object.entries(data.achievementDiaries || {}),
    combat = data.combatAchievements?.tasks || [],
    quests = data.quests || [];
  const matches = quests.length + diaries.length + combat.length;
  return (
    <>
      {data.cached && (
        <p className="cache-notice">
          {t(language, "cachedProgress", { date: relative(data.lastUpdated, language) })}
        </p>
      )}
      {!data.ok ? (
        <p>{t(language, "progressUnavailable")}</p>
      ) : (
        <>
          {(quests.length ||
            (!diaries.length && !combat.length && data.quests)) && (
            <h3>{t(language, "questMatches", { count: number(data.total_matches) })}</h3>
          )}
          {data.truncated && <p className="muted">{t(language, "questsTruncated")}</p>}
          {quests.map((quest, i) => (
            <article
              className={`progress-entry state-${questStatus(quest.state)}`}
              key={i}
            >
              <strong>{quest.displayName || quest.name}</strong>
              <small>{quest.state || t(language, "noState")}</small>
            </article>
          ))}
          {diaries.map(([region, diary]) => (
            <section key={region}>
              <h3>{region}</h3>
              <div className="tier-grid">
                {Object.entries(diary.tiers || {}).map(([tier, done]) => (
                  <p className="data-row" key={tier}>
                    {tier}
                    <span>{done ? t(language, "completed") : t(language, "pending")}</span>
                  </p>
                ))}
              </div>
              {diary.tasks?.map((task, i) => (
                <p key={i}>
                  [{task.tier}] {task.name} ·{" "}
                  {task.completed ? t(language, "completed") : t(language, "pending")}
                </p>
              ))}
              {diary.truncated && (
                <p className="muted">{t(language, "diariesTruncated")}</p>
              )}
            </section>
          ))}
          {!!combat.length && (
            <h3>
              {t(language, "combatMatches", { count: number(data.combatAchievements?.total_matches) })}
            </h3>
          )}
          {combat.map((task, i) => (
            <article className="progress-entry" key={i}>
              <strong>{task.name}</strong>
              <small>
                {task.tier} · {task.monster} ·{" "}
                {task.completed ? t(language, "completed") : t(language, "pending")}
              </small>
            </article>
          ))}
          {data.combatAchievements?.truncated && (
            <p className="muted">{t(language, "combatTruncated")}</p>
          )}
          {!matches && <p>{t(language, "filterNoMatches")}</p>}
        </>
      )}
    </>
  );
}
