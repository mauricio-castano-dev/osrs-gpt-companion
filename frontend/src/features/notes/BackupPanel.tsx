import { useRef, useState, type ChangeEvent } from "react";
import { useApp } from "@/api/AppContext";
import { api, errorText } from "@/api/client";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import type { BackupImportSummary, BackupPayload } from "@/types/osrs";

const MAX_BACKUP_BYTES = 512 * 1024;

export function BackupPanel({ onImported }: { onImported?: () => void }) {
  const { language, busy } = useApp();
  const fileInput = useRef<HTMLInputElement>(null);
  const [working, setWorking] = useState<"export" | "import" | null>(null);
  const [status, setStatus] = useState("");
  const disabled = busy || working !== null;

  async function exportBackup() {
    if (disabled) return;
    setWorking("export");
    setStatus("");
    try {
      const data = await api<BackupPayload>("/api/backup/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `runescribe-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 0);
      }
      setStatus(t(language, "backupExportDone"));
    } catch (err) {
      setStatus(errorText(err));
    } finally {
      setWorking(null);
    }
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file || disabled) return;
    if (file.size > MAX_BACKUP_BYTES) {
      setStatus(t(language, "backupTooLarge"));
      return;
    }
    setWorking("import");
    setStatus("");
    try {
      const contents = await file.text();
      let payload: unknown;
      try {
        payload = JSON.parse(contents);
      } catch {
        setStatus(t(language, "backupInvalidJson"));
        return;
      }
      const { imported, skipped } = await api<BackupImportSummary>("/api/backup/import", payload);
      setStatus(t(language, "backupImportDone", {
        ...imported,
        skipped: Object.values(skipped).reduce((total, count) => total + count, 0),
      }));
      onImported?.();
    } catch (err) {
      setStatus(errorText(err));
    } finally {
      setWorking(null);
    }
  }

  return (
    <details className="section-box backup-panel">
      <summary>{t(language, "backupTitle")}</summary>
      <p className="muted">{t(language, "backupDescription")}</p>
      <div className="backup-actions">
        <Button id="backup-export-btn" type="button" variant="outline" disabled={disabled} onClick={() => void exportBackup()}>
          {t(language, working === "export" ? "backupExporting" : "backupExport")}
        </Button>
        <input
          id="backup-import-input"
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="backup-file-input"
          tabIndex={-1}
          aria-label={t(language, "backupFileLabel")}
          disabled={disabled}
          onChange={(event) => void importBackup(event)}
        />
        <Button id="backup-import-btn" type="button" variant="outline" disabled={disabled} onClick={() => fileInput.current?.click()}>
          {t(language, working === "import" ? "backupImporting" : "backupImport")}
        </Button>
      </div>
      <p id="backup-status" className="backup-status" role="status">{status}</p>
    </details>
  );
}
