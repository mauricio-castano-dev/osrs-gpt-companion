import { LANGUAGES, t, type Language } from "@/lib/i18n";
import { useRef, useState } from "react";
import {
  Menu,
  Backpack,
  BookOpen,
  NotebookPen,
  RotateCcw,
  Pin,
  PanelsTopLeft,
} from "lucide-react";
import { useApp } from "@/api/AppContext";
import { useClock } from "@/hooks/useClock";
import { relative } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { CharacterHero } from "@/features/character/CharacterHero";
import { GameIcon } from "@/components/ui/game-icon";
import type { Section } from "@/types/osrs";
export function TopAppBar({
  navigate,
  openBank,
}: {
  navigate: (section: Section) => void;
  openBank: () => void;
}) {
  const {
    language,
    changeLanguage,
    status,
    connected,
    busy,
    models,
    stateFiles,
    stateFileError,
    switchStateFile,
    ask,
    changeModel,
    windowPending,
    toggleAlwaysOnTop,
    toggleWindowMode,
  } = useApp();
  const [showPath, setShowPath] = useState(false);
  const [path, setPath] = useState("");
  const pathInput = useRef<HTMLInputElement>(null);
  function closePath() {
    setShowPath(false);
    setPath("");
  }
  const native = Boolean(status?.window?.native);
  const pinned = Boolean(status?.window?.always_on_top);
  useClock();
  return (
    <header className="top-app-bar">
      <div className="top-line">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("chat");
          }}
        >
          <GameIcon name="attack" />
          <span>
            Rune<b>Scribe</b>
          </span>
        </a>
        <div
          id="connection"
          className={`connection ${connected && status?.stats.ok ? "online" : ""}`}
          role="status"
        >
          {connected && status?.stats.ok
            ? t(language, "snapshotReady")
            : connected
              ? t(language, "snapshotWaiting")
              : t(language, "offline")}
        </div>
        <small id="live-freshness">
          {t(language, "report")}{" "}
          {connected ? relative(status?.lastUpdated, language) : t(language, "noCurrentData")}
        </small>
        <div className="quick-actions">
          <Button
            className="window-pin"
            variant="outline"
            aria-label={t(language, "pinWindow")}
            aria-pressed={pinned}
            disabled={!native || windowPending}
            title={
              native ? t(language, "alwaysOnTop") : t(language, "nativeOnly")
            }
            onClick={() => void toggleAlwaysOnTop()}
          >
            <Pin size={16} />
          </Button>
          <Button variant="outline" aria-label={t(language, "openBank")} onClick={openBank}>
            <Backpack size={16} />
          </Button>
          <Button
            variant="outline"
            aria-label={t(language, "openOracle")}
            onClick={() => navigate("oracle")}
          >
            <BookOpen size={16} />
          </Button>
          <Button
            variant="outline"
            aria-label={t(language, "openNotes")}
            onClick={() => navigate("memory")}
          >
            <NotebookPen size={16} />
          </Button>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" aria-label={t(language, "openMenu")}>
              <Menu size={20} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onCloseAutoFocus={(event) => {
            if (pathInput.current) {
              event.preventDefault();
              pathInput.current.focus();
            }
          }}>
            <DropdownMenuLabel>{t(language, "window")}</DropdownMenuLabel>
            <DropdownMenuItem
              disabled={!native || windowPending}
              onSelect={() => void toggleAlwaysOnTop()}
            >
              <Pin size={16} />
              {pinned ? t(language, "unpinWindow") : t(language, "pinOnTop")}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!native || windowPending}
              onSelect={() => void toggleWindowMode()}
            >
              <PanelsTopLeft size={16} />
              {status?.window?.mode === "wide"
                ? t(language, "compactView")
                : t(language, "wideView")}
            </DropdownMenuItem>
            {!native && (
              <p className="file-path">
                {t(language, "nativeControls")}
              </p>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{t(language, "shortcuts")}</DropdownMenuLabel>
            <DropdownMenuItem onSelect={openBank}>{t(language, "openBank")}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate("oracle")}>
              {t(language, "viewOracle")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate("memory")}>
              {t(language, "viewNotes")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{t(language, "connectedFile")}</DropdownMenuLabel>
            <p className="file-path">{status?.state_file || t(language, "noFile")}</p>
            {stateFiles.map((item) => (
              <DropdownMenuItem
                key={item.path}
                className="state-file-item"
                disabled={busy || item.active}
                onSelect={() => {
                  closePath();
                  void switchStateFile(item.path);
                }}
              >
                {item.name} ({item.filename})
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem
              disabled={busy}
              onSelect={() => {
                if (showPath) closePath();
                else setShowPath(true);
              }}
            >
              {t(language, "changeJsonFile")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {showPath && (
        <form className="state-file-bar" onSubmit={async (event) => {
          event.preventDefault();
          if (path.trim() && await switchStateFile(path)) closePath();
        }}>
          <input
            ref={pathInput}
            aria-label={t(language, "characterJsonPath")}
            value={path}
            maxLength={4096}
            disabled={busy}
            onChange={(event) => setPath(event.target.value)}
          />
          <Button type="submit" size="sm" disabled={busy || !path.trim()}>
            {t(language, "connectStateFile")}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={closePath}>
            {t(language, "cancel")}
          </Button>
        </form>
      )}
      {stateFileError && <p className="error" role="alert">{stateFileError}</p>}
      <CharacterHero />
      <div className="model-controls">
        <span id="model-label">
          {status ? t(language, "model", { model: status.model }) : t(language, "loadingModel")}
        </span>
        <select
          id="model-select"
          aria-label={t(language, "selectModel")}
          hidden={!models.length}
          value={status?.model || ""}
          disabled={busy}
          onChange={(e) => void changeModel(e.target.value)}
        >
          {!status?.model && <option value="">{t(language, "loading")}</option>}
          {models.map((model) => (
            <option key={model.slug} value={model.slug}>
              {model.display_name}
            </option>
          ))}
        </select>
        <select
          id="language-select"
          aria-label={t(language, "language")}
          value={language}
          disabled={busy}
          onChange={(e) => void changeLanguage(e.target.value as Language)}
        >
          {LANGUAGES.map((value) => (
            <option key={value} value={value}>{value.toUpperCase()}</option>
          ))}
        </select>
        <Button
          id="clear"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => void ask("/limpiar")}
        >
          <RotateCcw size={13} />
          {t(language, "clearChat")}
        </Button>
        <p id="state-path" className="sr-only">
          {status?.state_file || t(language, "noConnectedFile")}
        </p>
      </div>
    </header>
  );
}
