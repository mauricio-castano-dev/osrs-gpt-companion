import ReactMarkdown from "react-markdown";
import type { Message, Metrics } from "@/types/osrs";
import { relative } from "@/lib/format";
import { GameIcon } from "@/components/ui/game-icon";
const tools: Record<string, [icon: string, label: string]> = {
  query_player_stats: ["stats", "Estadísticas y timers"],
  query_player_bank: ["bank", "Banco y equipo"],
  query_quests_and_diaries: ["quests", "Misiones y logros"],
  check_ge_price: ["ge", "Precios del GE"],
  search_osrs_wiki: ["wiki", "OSRS Wiki"],
  save_agent_memory: ["memory", "Guardar nota"],
  recall_agent_memory: ["recall", "Consultar notas"],
};
export function MessageBubble({ message }: { message: Message }) {
  const used = message.tools_used ?? [];
  return (
    <article className={`message-bubble ${message.role}`}>
      <small>{message.role === "user" ? "Tú" : "RuneScribe"}</small>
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
              ? `Consultas realizadas (${used.length})`
              : "Detalles de la respuesta"}
          </summary>
          {used.length > 0 && <div className="tool-chips">
            {used.map((tool, i) => {
              const [icon, label] = Object.prototype.hasOwnProperty.call(tools, tool.name)
                ? tools[tool.name]
                : ["quests", "Consulta local"];
              return (
                <span key={i} className={tool.ok ? "" : "failed"}>
                  <GameIcon name={icon} />
                  {label}
                  {tool.ok ? "" : " · sin datos"}
                </span>
              );
            })}
          </div>}
          {message.metrics && <ResponseMetrics metrics={message.metrics} />}
        </details>
      )}
      {message.lastUpdated && (
        <small className="muted">
          Reporte: {relative(message.lastUpdated)}
        </small>
      )}
    </article>
  );
}

function ResponseMetrics({ metrics }: { metrics: Metrics }) {
  const { duration_ms, rounds, input_tokens, output_tokens, total_tokens } = metrics;
  const tokens = [
    ["Entrada", input_tokens],
    ["Salida", output_tokens],
    ["Total", total_tokens],
  ].flatMap(([label, count]) =>
    typeof count === "number" ? [`${label}: ${count}`] : [],
  );
  return (
    <div className="metrics-row">
      <span>{duration_ms < 1000 ? `${duration_ms} ms` : `${(duration_ms / 1000).toFixed(1)} s`}</span>
      <span>{rounds} {rounds === 1 ? "ronda" : "rondas"}</span>
      {tokens.length > 0 && <span>{tokens.join(" · ")} tokens</span>}
    </div>
  );
}
