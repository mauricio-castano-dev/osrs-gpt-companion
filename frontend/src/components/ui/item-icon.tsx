import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ItemIcon({ itemId, className, fallback }: {
  itemId?: number | null;
  className?: string;
  fallback?: ReactNode;
}) {
  const [failedId, setFailedId] = useState<number | null>(null);
  const [previousId, setPreviousId] = useState(itemId);
  if (!Object.is(previousId, itemId)) {
    setPreviousId(itemId);
    setFailedId(null);
  }
  const valid = typeof itemId === "number" && Number.isInteger(itemId)
    && itemId >= 1 && itemId <= 99999;
  if (!valid || failedId === itemId) return <>{fallback ?? null}</>;
  return <img className={cn("item-icon", className)}
    src={`/api/item-icon/${itemId}`} alt="" width={24} height={24}
    loading="lazy" decoding="async" onError={() => setFailedId(itemId)} />;
}
