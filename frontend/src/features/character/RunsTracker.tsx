import { useEffect, useRef, useState } from "react";
import { Bell, BellOff, X } from "lucide-react";
import { t, type Language } from "@/lib/i18n";
import { useApp } from "@/api/AppContext";
import { useClock } from "@/hooks/useClock";
import { countdown } from "@/lib/format";
import type { Activity } from "@/types/osrs";
import { Section } from "@/components/ui/section";
import { Button } from "@/components/ui/button";
import { notifyRunReady, playReadyChime } from "@/lib/alerts";

const alertsPreference = "runescribe.run_alerts";

function isReady(item: Activity, now: number) {
  return item.state !== "DEAD" && item.state !== "EMPTY" && (
    ["HARVESTABLE", "READY", "COMPLETE"].includes(item.state || "") ||
    Date.parse(item.readyAt || "") <= now
  );
}

function runName(item: Activity, bird: boolean, language: Language) {
  return bird
    ? t(language, "birdhouseName", { house: item.house || t(language, "trap") })
    : item.crop || item.patch || t(language, "patch");
}

function runLocation(item: Activity) {
  return [item.patch, item.region, item.space].filter(Boolean).join(" · ");
}
function entries(value: Activity[] | { entries?: Activity[] } | undefined) {
  return Array.isArray(value) ? value : value?.entries || [];
}
const herbs = /\b(guam|marrentill|tarromin|harralander|ranarr|toadflax|irit|avantoe|kwuarm|snapdragon|cadantine|lantadyme|dwarf weed|torstol|goutweed|huasca)\b/i;
const fruitTrees = /\b(apple|banana|orange|curry|pineapple|papaya|palm|dragonfruit)\b/i;
const regularTrees = /\b(oak|willow|maple|yew|magic)\b/i;

function groupFarming(farming: Activity[], language: Language) {
  const herb: Activity[] = [], tree: Activity[] = [], fruitTree: Activity[] = [], other: Activity[] = [];
  for (const item of farming) {
    const patch = `${item.type ?? ""} ${item.patch ?? ""}`;
    const crop = item.crop ?? "";
    if (/herb/i.test(patch) || herbs.test(crop)) herb.push(item);
    else if (/fruit/i.test(patch) || fruitTrees.test(crop)) fruitTree.push(item);
    else if ((/\btree\b/i.test(patch) && !/(hardwood|fruit|calquat|redwood|celastrus|spirit|crystal|hespori)/i.test(patch)) || regularTrees.test(crop)) tree.push(item);
    else other.push(item);
  }
  return [
    { title: t(language, "herbPatches"), items: herb },
    { title: t(language, "treePatches"), items: tree },
    { title: t(language, "fruitTreePatches"), items: fruitTree },
    ...(other.length ? [{ title: t(language, "otherCrops"), items: other }] : []),
  ];
}

function RunGroup({title, items, now, bird = false}: {
  title: string;
  items: Activity[];
  now: number;
  bird?: boolean;
}) {
  return (
    <section className="run-group">
      <h3>{title} <span className="caption">({items.length})</span></h3>
      <div id={bird ? "birdhouses" : undefined}>
        {items.map((item, index) => (
          <Run key={index} item={item} now={now} bird={bird} />
        ))}
      </div>
    </section>
  );
}

function Run({
  item,
  bird = false,
  now,
}: {
  item: Activity;
  bird?: boolean;
  now: number;
}) {
  const { language } = useApp();
  const text = countdown(item.readyAt, item.state, now || undefined, language);
  const ready = isReady(item, now);
  return (
    <article
      className={`activity ${item.state === "DEAD" ? "dead" : ready ? "ready" : "growing"}`}
    >
      <strong>
        {runName(item, bird, language)}
      </strong>
      <small>
        {item.patch || item.region || item.space || t(language, "noLocation")} ·{" "}
        {item.state || t(language, "noState")}
        {typeof item.stage === "number" &&
        typeof item.stages === "number" &&
        item.stages > 0
          ? t(language, "stage", { stage: item.stage, total: item.stages })
          : ""}
      </small>
      {(ready || text) && <small className="timer-badge">{ready ? t(language, "ready") : text}</small>}
    </article>
  );
}
export function RunsTracker() {
  const { language, status, connected } = useApp();
  const now = useClock();
  const timers = connected && status?.stats.ok ? status.stats.timers : null;
  const farming = entries(timers?.farming),
    birds = entries(timers?.birdhouses);
  const [alertsEnabled, setAlertsEnabled] = useState(() => {
    try {
      return localStorage.getItem(alertsPreference) === "true";
    } catch {
      return false;
    }
  });
  const notified = useRef(new Set<string>());
  const [banner, setBanner] = useState<{ file: string; items: string[] } | null>(null);
  const file = status?.state_file ?? "";
  const readyCount = farming.filter((item) => isReady(item, now)).length
    + birds.filter((item) => isReady(item, now)).length;

  useEffect(() => {
    if (!alertsEnabled || !timers) return;
    const prefix = JSON.stringify(file) + ":";
    const readyKeys = new Set<string>();
    const occurrences = new Map<string, number>();
    const fresh: string[] = [];
    for (const [bird, items] of [[false, entries(timers.farming)], [true, entries(timers.birdhouses)]] as const) {
      for (const item of items) {
        const identity = prefix + JSON.stringify([
          bird, item.type, item.patch, item.region, item.space, item.crop, item.house, item.readyAt,
        ]);
        const occurrence = occurrences.get(identity) ?? 0;
        occurrences.set(identity, occurrence + 1);
        if (!isReady(item, now)) continue;
        const key = identity + ":" + occurrence;
        readyKeys.add(key);
        if (notified.current.has(key)) continue;
        notified.current.add(key);
        const name = runName(item, bird, language);
        const location = runLocation(item);
        fresh.push(location && location !== name ? `${name} (${location})` : name);
      }
    }
    for (const key of notified.current) {
      if (key.startsWith(prefix) && !readyKeys.has(key)) notified.current.delete(key);
    }
    if (!fresh.length) return;
    playReadyChime();
    setBanner({ file, items: fresh });
    notifyRunReady(t(language, "runReadyAlert"), fresh.join("\n"));
  }, [alertsEnabled, file, language, now, timers]);

  function toggleAlerts() {
    const enabled = !alertsEnabled;
    setAlertsEnabled(enabled);
    if (!enabled) setBanner(null);
    try {
      localStorage.setItem(alertsPreference, String(enabled));
    } catch {
      // The toggle still works for this session.
    }
  }
  return (
    <Section title={t(language, "farmingBirdhouses")} icon="farming" collapsible open>
      <span id="patch-count" className="caption">
        {farming.length ? t(language, "activePatches", { count: farming.length }) : ""}
      </span>
      <div className="run-alerts-bar">
        {readyCount > 0 && <span className="ready-pill">{t(language, "readyRunsCount", { count: readyCount })}</span>}
        <Button id="run-alerts-toggle" size="sm" variant="outline" aria-pressed={alertsEnabled} onClick={toggleAlerts}>
          {alertsEnabled ? <Bell aria-hidden="true" /> : <BellOff aria-hidden="true" />}
          {t(language, "runAlerts")}
        </Button>
      </div>
      {alertsEnabled && banner?.file === file && (
        <div className="run-alert-banner" role="status">
          <div>
            <strong>{t(language, "runReadyAlert")}</strong>
            <ul>{banner.items.map((item, index) => <li key={index}>{item}</li>)}</ul>
          </div>
          <Button size="icon" variant="ghost" aria-label={t(language, "dismissAlert")} onClick={() => setBanner(null)}>
            <X aria-hidden="true" />
          </Button>
        </div>
      )}
      <div id="farming">
        {groupFarming(farming, language).map(({ title, items }) => (
          <RunGroup key={title} title={title} items={items} now={now} />
        ))}
      </div>
      <RunGroup title={t(language, "birdhouses")} items={birds} now={now} bird />
      {!farming.length && !birds.length && (
        <p className="muted">{t(language, "noActivities")}</p>
      )}
    </Section>
  );
}
