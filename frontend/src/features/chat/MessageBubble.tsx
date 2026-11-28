import ReactMarkdown from "react-markdown";
import type { Message } from "@/types/osrs";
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
      {!!message.tools_used?.length && (
        <details className="tool-details">
          <summary>Consultas realizadas ({message.tools_used.length})</summary>
          <div className="tool-chips">
            {message.tools_used.map((tool, i) => {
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
          </div>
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
