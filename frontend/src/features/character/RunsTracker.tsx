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

function groupFarming(farming: Activity[]) {
  const herb: Activity[] = [], tree: Activity[] = [], other: Activity[] = [];
  for (const item of farming) {
    const patch = `${item.type ?? ""} ${item.patch ?? ""}`;
    const crop = item.crop ?? "";
    if (/herb/i.test(patch) || herbs.test(crop)) herb.push(item);
    else if (/(tree|hardwood|calquat|redwood|celastrus|hespori|spirit)/i.test(patch) || trees.test(crop)) tree.push(item);
    else other.push(item);
  }
  return [
    { title: "Herb patches", items: herb },
    { title: "Tree patches", items: tree },
    ...(other.length ? [{ title: "Otros cultivos", items: other }] : []),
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
  const text = countdown(item.readyAt, item.state, now || undefined);
  const ready =
    ["HARVESTABLE", "READY", "COMPLETE"].includes(item.state || "") ||
    text === "Listo para recoger";
  return (
    <article
      className={`activity ${item.state === "DEAD" ? "dead" : ready ? "ready" : "growing"}`}
    >
      <strong>
        {bird
          ? `Birdhouse · ${item.house || "Trampa"}`
          : item.crop || item.patch || "Parche"}
      </strong>
      <small>
        {item.patch || item.region || item.space || "Sin ubicación"} ·{" "}
        {item.state || "Sin estado"}
        {typeof item.stage === "number" &&
        typeof item.stages === "number" &&
        item.stages > 0
          ? ` · Etapa ${item.stage}/${item.stages}`
          : ""}
      </small>
      {text && <small className="timer-badge">{text}</small>}
    </article>
  );
}
export function RunsTracker() {
  const { status, connected } = useApp();
  const now = useClock();
  const timers = connected && status?.stats.ok ? status.stats.timers : null;
  const farming = entries(timers?.farming),
    birds = entries(timers?.birdhouses);
  return (
    <Section title="Farming & Birdhouses" icon="farming" collapsible open>
      <span id="patch-count" className="caption">
        {farming.length ? `${farming.length} ACTIVOS` : ""}
      </span>
      <div id="farming">
        {groupFarming(farming).map(({ title, items }) => (
          <RunGroup key={title} title={title} items={items} now={now} />
        ))}
      </div>
      <RunGroup title="Birdhouses" items={birds} now={now} bird />
      {!farming.length && !birds.length && (
        <p className="muted">No hay actividades registradas.</p>
      )}
    </Section>
  );
}
