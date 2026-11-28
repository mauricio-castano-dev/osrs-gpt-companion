import { t, type TranslationKey } from "@/lib/i18n";
import { useLanguage } from "@/api/AppContext";
import ReactMarkdown from "react-markdown";
import type { Message, Metrics } from "@/types/osrs";
import { relative } from "@/lib/format";
import { GameIcon } from "@/components/ui/game-icon";
const tools: Record<string, [icon: string, label: TranslationKey]> = {
  query_player_stats: ["stats", "statsTimers"],
  query_player_bank: ["bank", "bankGear"],
  query_quests_and_diaries: ["quests", "questsAchievements"],
  check_ge_price: ["ge", "gePrices"],
  search_osrs_wiki: ["wiki", "wikiName"],
  save_agent_memory: ["memory", "saveNote"],
  recall_agent_memory: ["recall", "readNotes"],
};
export function MessageBubble({ message }: { message: Message }) {
  const language = useLanguage();
  const used = message.tools_used ?? [];
  return (
    <article className={`message-bubble ${message.role}`}>
      <small>{message.role === "user" ? t(language, "you") : "RuneScribe"}</small>
      <div className="markdown">
        {message.role === "assistant" ? (
          <ReactMarkdown
            skipHtml
            components={{
              img: () => null,
              a: ({ href, children }) =>
                href && /^https?:\/\//i.test(href) ? (
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {children}
                  </a>
                ) : (
                  <span>{children}</span>
                ),
            }}
          >
            {message.content}
          </ReactMarkdown>
        ) : (
          message.content
        )}
      </div>
      {(used.length > 0 || Boolean(message.metrics)) && (
        <details className="tool-details">
          <summary>
            {used.length
              ? t(language, "toolsUsed", { count: used.length })
              : t(language, "responseDetails")}
          </summary>
          {used.length > 0 && <div className="tool-chips">
            {used.map((tool, i) => {
              const [icon, label] = Object.prototype.hasOwnProperty.call(tools, tool.name)
                ? tools[tool.name]
                : ["quests", "localQuery" as const];
              return (
                <span key={i} className={tool.ok ? "" : "failed"}>
                  <GameIcon name={icon} />
                  {t(language, label)}
                  {tool.ok ? "" : t(language, "toolNoData")}
                </span>
              );
            })}
          </div>}
          {message.metrics && <ResponseMetrics metrics={message.metrics} />}
        </details>
      )}
      {message.lastUpdated && (
        <small className="muted">
          {t(language, "report")} {relative(message.lastUpdated, language)}
        </small>
      )}
    </article>
  );
}

function ResponseMetrics({ metrics }: { metrics: Metrics }) {
  const language = useLanguage();
  const { duration_ms, rounds, input_tokens, output_tokens, total_tokens } = metrics;
  const tokens = [
    [t(language, "input"), input_tokens],
    [t(language, "output"), output_tokens],
    [t(language, "total"), total_tokens],
  ].flatMap(([label, count]) =>
    typeof count === "number" ? [`${label}: ${count}`] : [],
  );
  return (
    <div className="metrics-row">
      <span>{duration_ms < 1000 ? `${duration_ms} ms` : `${(duration_ms / 1000).toFixed(1)} s`}</span>
      <span>{rounds} {rounds === 1 ? t(language, "round") : t(language, "rounds")}</span>
      {tokens.length > 0 && <span>{tokens.join(" · ")} tokens</span>}
    </div>
  );
}
