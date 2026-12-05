import { ItemIcon } from "@/components/ui/item-icon";
import { t } from "@/lib/i18n";
import { useLanguage } from "@/api/AppContext";
import { useState } from "react";
import { Section } from "@/components/ui/section";
import { Button } from "@/components/ui/button";
import { useQuery } from "@/hooks/useQuery";
import type { GE, Wiki } from "@/types/osrs";
import { number, relative } from "@/lib/format";
export function DirectOracle({ onWatchItem }: { onWatchItem?: (itemName: string) => void } = {}) {
  const language = useLanguage();
  const [text, setText] = useState(""),
    [mode, setMode] = useState("ge"),
    [query, setQuery] = useState<{
      q: string;
      mode: string;
      id: number;
    } | null>(null);
  const { data, error, loading } = useQuery<GE | Wiki>(
    query ? `/api/${query.mode}?q=${encodeURIComponent(query.q)}` : null,
    query?.id,
  );
  function reset() {
    setQuery(null);
  }
  const stamp = (n?: number | null) =>
    typeof n === "number" && Number.isFinite(new Date(n * 1000).getTime())
      ? relative(new Date(n * 1000).toISOString(), language)
      : t(language, "noDate");
  return (
    <Section title={t(language, "oracleTitle")} icon="wiki" collapsible open>
      <form
        id="oracle-form"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(
            text.trim() ? { q: text.trim(), mode, id: Date.now() } : null,
          );
        }}
      >
        <label className="sr-only" htmlFor="oracle-search">
          {t(language, "oracleSearch")}
        </label>
        <input
          id="oracle-search"
          type="search"
          maxLength={100}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            reset();
          }}
          placeholder={t(language, "oraclePlaceholder")}
        />
        <div className="filter-row">
          <select
            id="oracle-mode"
            aria-label={t(language, "queryMode")}
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              reset();
            }}
          >
            <option value="ge">{t(language, "geMode")}</option>
            <option value="wiki">{t(language, "wikiName")}</option>
          </select>
          <Button id="oracle-submit" type="submit" disabled={loading}>
            {t(language, "query")}
          </Button>
        </div>
      </form>
      <div id="oracle-results" className="result-stack" role="status">
        {!query ? (
          <p className="muted">
            {t(language, "oraclePrompt")}
          </p>
        ) : loading ? (
          <p>{t(language, "wikiLoading")}</p>
        ) : error ? (
          <p>{error}</p>
        ) : data && "matches" in data ? (
          <>
            {!data.matches.length && (
              <p>{t(language, "noGeResults")}</p>
            )}
            {data.matches.map((item, i) => (
              <article className="oracle-card" key={i}>
                <strong className="item-label"><ItemIcon itemId={item.id} /><span>{item.name}</span></strong>
                <p>
                  {t(language, "geInstant", { high: number(item.high), low: number(item.low) })}
                </p>
                <small>
                  {t(language, "geLimit", { limit: number(item.limit), alch: number(item.highalch) })}
                </small>
                <small>
                  {t(language, "geTime", { buy: stamp(item.highTime), sell: stamp(item.lowTime) })}
                </small>
                {onWatchItem && (
                  <Button size="sm" variant="secondary" onClick={() => onWatchItem(item.name)}>
                    {t(language, "watchlistWatchButton")}
                  </Button>
                )}
              </article>
            ))}
            {!!data.matches.length && (
              <p className="muted">
                {t(language, "observedPrices")}
              </p>
            )}
          </>
        ) : data && "results" in data ? (
          <>
            {data.extract && <p className="wiki-extract">{data.extract}</p>}
            {data.results
              .filter((item) =>
                item.url.startsWith("https://oldschool.runescape.wiki/"),
              )
              .map((item, i) => (
                <a
                  key={i}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {item.title}
                </a>
              ))}
            {!data.results.length && <p>{t(language, "noWikiResults")}</p>}
            {data.truncated && (
              <p className="muted">
                {t(language, "truncatedExtract")}
              </p>
            )}
          </>
        ) : null}
      </div>
    </Section>
  );
}
