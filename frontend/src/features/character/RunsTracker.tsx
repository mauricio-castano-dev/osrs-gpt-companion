import { t, type Language } from "@/lib/i18n";
import { useApp } from "@/api/AppContext";
import { useClock } from "@/hooks/useClock";
import { countdown } from "@/lib/format";
import type { Activity } from "@/types/osrs";
import { Section } from "@/components/ui/section";
function entries(value: Activity[] | { entries?: Activity[] } | undefined) {
  return Array.isArray(value) ? value : value?.entries || [];
}
const herbs = /\b(guam|marrentill|tarromin|harralander|ranarr|toadflax|irit|avantoe|kwuarm|snapdragon|cadantine|lantadyme|dwarf weed|torstol|goutweed|huasca)\b/i;
const trees = /\b(oak|willow|maple|yew|magic|apple|banana|orange|curry|pineapple|papaya|palm|dragonfruit|teak|mahogany|calquat|redwood|celastrus|spirit|crystal)\b/i;

function groupFarming(farming: Activity[], language: Language) {
  const herb: Activity[] = [], tree: Activity[] = [], other: Activity[] = [];
  for (const item of farming) {
    const patch = `${item.type ?? ""} ${item.patch ?? ""}`;
    const crop = item.crop ?? "";
    if (/herb/i.test(patch) || herbs.test(crop)) herb.push(item);
    else if (/(tree|hardwood|calquat|redwood|celastrus|hespori|spirit)/i.test(patch) || trees.test(crop)) tree.push(item);
    else other.push(item);
  }
  return [
    { title: t(language, "herbPatches"), items: herb },
    { title: t(language, "treePatches"), items: tree },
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
  const ready =
    ["HARVESTABLE", "READY", "COMPLETE"].includes(item.state || "") ||
    text === t(language, "ready");
  return (
    <article
      className={`activity ${item.state === "DEAD" ? "dead" : ready ? "ready" : "growing"}`}
    >
      <strong>
        {bird
          ? t(language, "birdhouseName", { house: item.house || t(language, "trap") })
          : item.crop || item.patch || t(language, "patch")}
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
      {text && <small className="timer-badge">{text}</small>}
    </article>
  );
}
export function RunsTracker() {
  const { language, status, connected } = useApp();
  const now = useClock();
  const timers = connected && status?.stats.ok ? status.stats.timers : null;
  const farming = entries(timers?.farming),
    birds = entries(timers?.birdhouses);
  return (
    <Section title={t(language, "farmingBirdhouses")} icon="farming" collapsible open>
      <span id="patch-count" className="caption">
        {farming.length ? t(language, "activePatches", { count: farming.length }) : ""}
      </span>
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
