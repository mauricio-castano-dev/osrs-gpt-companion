import { ItemIcon } from "@/components/ui/item-icon";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLanguage } from "@/api/AppContext";
import { api, errorText } from "@/api/client";
import { Button } from "@/components/ui/button";
import { GameIcon } from "@/components/ui/game-icon";
import { t, type TranslationKey } from "@/lib/i18n";
import type { AlchResponse, WatchlistResponse } from "@/types/osrs";

export function MarketPanel({ watchlistRevision = 0 }: { watchlistRevision?: number }) {
  const language = useLanguage();
  const [mode, setMode] = useState<"watchlist" | "alch">("watchlist");
  const [watchlist, setWatchlist] = useState<WatchlistResponse | null>(null);
  const [watchBusy, setWatchBusy] = useState<"refresh" | "mutation" | null>(null);
  const [notice, setNotice] = useState<TranslationKey | null>(null);
  const [watchError, setWatchError] = useState("");
  const [alch, setAlch] = useState<AlchResponse | null>(null);
  const [alchBusy, setAlchBusy] = useState(false);
  const [alchError, setAlchError] = useState("");
  const watchRead = useRef<AbortController | null>(null);
  const format = new Intl.NumberFormat(language);

  useEffect(() => {
    const controller = new AbortController();
    watchRead.current = controller;
    api<WatchlistResponse>("/api/watchlist", undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setWatchlist(data);
          setWatchError("");
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setWatchError(errorText(err));
      });
    return () => controller.abort();
  }, [watchlistRevision]);

  async function updateWatchlist(path: string, body?: object) {
    watchRead.current?.abort();
    setWatchBusy(body ? "mutation" : "refresh");
    setNotice(null);
    setWatchError("");
    try {
      const data = await api<WatchlistResponse>(path, body);
      watchRead.current?.abort();
      setWatchlist(data);
      if (data.duplicate) setNotice("watchlistDuplicate");
      else if (data.saved) setNotice("watchlistAdded");
      else if (data.deleted) setNotice("watchlistRemoved");
      return data.saved;
    } catch (err) {
      setWatchError(errorText(err));
    } finally {
      setWatchBusy(null);
    }
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const item_name = String(fields.get("item")).trim();
    if (!item_name) return;
    if (await updateWatchlist("/api/watchlist", {
      item_name,
      target_buy: Number(fields.get("buy")) || null,
      target_sell: Number(fields.get("sell")) || null,
    })) form.reset();
  }

  async function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const q = String(fields.get("item")).trim();
    if (!q) return;
    const query = new URLSearchParams({ q });
    const nature = String(fields.get("nature"));
    if (nature) query.set("nature", nature);
    setAlchBusy(true);
    setAlchError("");
    setAlch(null);
    try {
      setAlch(await api<AlchResponse>(`/api/alch?${query}`));
    } catch (err) {
      setAlchError(errorText(err));
    } finally {
      setAlchBusy(false);
    }
  }

  const gp = (value: number | null) =>
    value === null ? t(language, "alchNoData") : `${format.format(value)} GP`;
  const metric = (label: TranslationKey, value: string, className?: string) => (
    <div><dt>{t(language, label)}</dt><dd className={className}>{value}</dd></div>
  );

  return (
    <details open className="section-box">
      <summary className="section-title">
        <GameIcon name="coins" />
        {t(language, "marketTitle")}
      </summary>
      <div className="market-tabs">
        <Button id="market-tab-watchlist" size="sm" variant="outline" aria-pressed={mode === "watchlist"}
          aria-controls="watchlist-panel" onClick={() => setMode("watchlist")}>
          {t(language, "watchlistTab")}
        </Button>
        <Button id="market-tab-alch" size="sm" variant="outline" aria-pressed={mode === "alch"}
          aria-controls="alch-panel" onClick={() => setMode("alch")}>
          {t(language, "alchTab")}
        </Button>
      </div>
      <div id="watchlist-panel" hidden={mode !== "watchlist"}>
        <form id="watchlist-form" className="market-form" onSubmit={add}>
          <label className="sr-only" htmlFor="watchlist-item-input">{t(language, "watchlistItemPlaceholder")}</label>
          <input id="watchlist-item-input" name="item" required maxLength={100}
            placeholder={t(language, "watchlistItemPlaceholder")} />
          <label className="sr-only" htmlFor="watchlist-buy-input">{t(language, "watchlistBuyPlaceholder")}</label>
          <input id="watchlist-buy-input" name="buy" type="number" min={1} max={2147483647}
            placeholder={t(language, "watchlistBuyPlaceholder")} />
          <label className="sr-only" htmlFor="watchlist-sell-input">{t(language, "watchlistSellPlaceholder")}</label>
          <input id="watchlist-sell-input" name="sell" type="number" min={1} max={2147483647}
            placeholder={t(language, "watchlistSellPlaceholder")} />
          <Button id="watchlist-add-btn" size="sm" type="submit" disabled={watchBusy !== null}>
            {t(language, "watchlistAdd")}
          </Button>
        </form>
        <Button id="watchlist-refresh-btn" size="sm" variant="outline"
          disabled={watchBusy !== null || !watchlist?.items.length}
          onClick={() => void updateWatchlist("/api/watchlist?refresh=1")}>
          {t(language, watchBusy === "refresh" ? "watchlistRefreshing" : "watchlistRefresh")}
        </Button>
        <div id="watchlist-notice" role="status">{watchError || (notice && t(language, notice))}</div>
        <div id="watchlist-list" className="result-stack">
          {watchlist?.items.length === 0 && <p className="muted">{t(language, "watchlistEmpty")}</p>}
          {watchlist?.items.map((item) => (
            <article className="watchlist-card" key={item.id}>
              <strong className="item-label"><ItemIcon itemId={item.item_id} /><span>{item.item_name}</span></strong>
              <dl className="market-metrics">
                {item.target_buy !== null && metric("watchlistBuyPlaceholder", format.format(item.target_buy))}
                {item.target_sell !== null && metric("watchlistSellPlaceholder", format.format(item.target_sell))}
                {watchlist.refreshed && (
                  <>
                    {metric("watchlistBuyPrice", gp(item.high))}
                    {metric("watchlistSellPrice", gp(item.low))}
                    {metric("watchlistNetMargin", gp(item.net_margin))}
                    {metric("watchlistAlchProfit", gp(item.alch_profit))}
                  </>
                )}
              </dl>
              {!watchlist.refreshed && <p className="muted">{t(language, "watchlistNoPrices")}</p>}
              {item.buy_alert && <span className="watchlist-alert">{t(language, "watchlistBuyAlert")}</span>}
              {item.sell_alert && <span className="watchlist-alert">{t(language, "watchlistSellAlert")}</span>}
              <Button size="sm" variant="outline" disabled={watchBusy !== null}
                aria-label={`${t(language, "watchlistRemove")} ${item.item_name}`}
                onClick={() => void updateWatchlist("/api/watchlist/delete", { id: item.id })}>
                {t(language, "watchlistRemove")}
              </Button>
            </article>
          ))}
        </div>
      </div>
      <div id="alch-panel" hidden={mode !== "alch"}>
        <form id="alch-form" className="market-form" onSubmit={calculate}>
          <label className="sr-only" htmlFor="alch-item-input">{t(language, "alchItemPlaceholder")}</label>
          <input id="alch-item-input" name="item" required maxLength={100}
            placeholder={t(language, "alchItemPlaceholder")} />
          <label className="sr-only" htmlFor="alch-nature-input">{t(language, "alchNaturePlaceholder")}</label>
          <input id="alch-nature-input" name="nature" type="number" min={1} max={10000}
            placeholder={t(language, "alchNaturePlaceholder")} />
          <Button id="alch-calc-btn" size="sm" type="submit" disabled={alchBusy}>
            {t(language, "alchCalculate")}
          </Button>
        </form>
        <div id="alch-results" className="result-stack" role="status" aria-busy={alchBusy}>
          {alchError || (!alch && !alchBusy && <p className="muted">{t(language, "alchPrompt")}</p>)}
          {alch && (
            <>
              <p>{t(language, "alchNatureCost")} · {gp(alch.nature_rune_cost)}</p>
              {!alch.matches.length && <p>{t(language, "alchNoResults")}</p>}
              {alch.matches.map((item) => (
                <article className="alch-card" key={item.name}>
                  <strong className="item-label"><ItemIcon itemId={item.id} /><span>{item.name}</span></strong>
                  <dl className="market-metrics">
                    {metric("alchProfitCast", gp(item.profit_per_cast),
                      item.profitable ? "alch-positive" : (item.profit_per_cast ?? 0) < 0 ? "alch-negative" : undefined)}
                    {metric("alchRoi", item.roi_pct === null ? t(language, "alchNoData") : `${format.format(item.roi_pct)}%`)}
                    {metric("alchLimitProfit", gp(item.profit_per_limit))}
                    <div>
                      <dt>{t(language, "alchHourly", { casts: format.format(alch.casts_per_hour) })}</dt>
                      <dd>{gp(item.profit_per_hour)}</dd>
                    </div>
                  </dl>
                </article>
              ))}
            </>
          )}
        </div>
      </div>
    </details>
  );
}
