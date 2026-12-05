import { ItemIcon } from "@/components/ui/item-icon";
import { t } from "@/lib/i18n";
import { useApp } from "@/api/AppContext";
import { useEffect, useState } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
  DrawerDescription,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { useDebounce } from "@/hooks/useDebounce";
import { useQuery } from "@/hooks/useQuery";
import { number } from "@/lib/format";
import type { Items } from "@/types/osrs";
export function BankDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { language } = useApp();
  const [mounted, setMounted] = useState(false),
    [search, set] = useState("");
  useEffect(() => setMounted(true), []);
  const q = useDebounce(search.trim());
  const result = useQuery<Items>(
    open && q ? "/api/bank?q=" + encodeURIComponent(q) : null,
  );
  const body = (
    <>
      <label className="sr-only" htmlFor="bank-search">
        {t(language, "bankSearch")}
      </label>
      <input
        id="bank-search"
        maxLength={100}
        type="search"
        value={search}
        onChange={(e) => set(e.target.value)}
        placeholder={t(language, "bankPlaceholder")}
      />
      <div id="bank-results" aria-live="polite" className="result-stack">
        {!q ? (
          <p className="muted">
            {t(language, "bankPrompt")}
          </p>
        ) : result.loading ? (
          <p>{t(language, "searching")}</p>
        ) : result.error ? (
          <p role="alert">{result.error}</p>
        ) : result.data?.ok ? (
          <>
            <h3>
              {t(language, "bankCount", {
                matches: number(result.data.bank?.total_matches),
                total: number(result.data.bank?.bank_total_items),
              })}
            </h3>
            {result.data.bank?.items?.map((item, i) => (
              <p className="data-row" key={i}>
                <span className="item-label"><ItemIcon itemId={item.itemId} /><span>{item.name}</span></span>
                <b>{number(item.quantity)}</b>
              </p>
            ))}
            {result.data.bank?.truncated && (
              <p className="muted">{t(language, "bankTruncated")}</p>
            )}
            <h3>{t(language, "inventory")}</h3>
            {result.data.inventory?.map((item, i) => (
              <p className="data-row" key={i}>
                <span className="item-label"><ItemIcon itemId={item.itemId} /><span>{item.name}</span></span>
                <b>{number(item.quantity)}</b>
              </p>
            ))}
            {!result.data.bank?.total_matches &&
              !result.data.inventory?.length && <p>{t(language, "noMatches")}</p>}
          </>
        ) : (
          <p>{t(language, "snapshotUnavailable")}</p>
        )}
      </div>
      <Button variant="outline" onClick={() => onOpenChange(false)}>
        {t(language, "closeBank")}
      </Button>
    </>
  );
  // Vaul requires a browser document. The first client render matches this static
  // SSR form; after hydration the same feature is managed by the accessible drawer.
  if (!mounted)
    return (
      <section hidden>
        <h2>{t(language, "bankInventory")}</h2>
        {body}
      </section>
    );
  return (
    <Drawer open={open} onOpenChange={onOpenChange} autoFocus>
      <DrawerContent className="bank-sheet">
        <DrawerTitle>{t(language, "bankInventory")}</DrawerTitle>
        <DrawerDescription>
          {t(language, "bankDescription")}
        </DrawerDescription>
        {body}
      </DrawerContent>
    </Drawer>
  );
}
