import { t } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { Plus, Send, Pencil, ChevronDown } from "lucide-react";
import { useApp } from "@/api/AppContext";
import { Button } from "@/components/ui/button";
import { MessageBubble } from "./MessageBubble";
import { ThinkingIndicator } from "./ThinkingIndicator";
import { ConversationPanel, ThreadRenameForm } from "./ConversationPanel";
const suggestions = [
  ["goalQuestion", "goalSuggestion"],
  ["farmingQuestion", "farmingSuggestion"],
  ["capeQuestion", "capeSuggestion"],
] as const;
export function ChatView() {
  const {
    language,
    messages, ask, busy, error, threads, activeThreadId,
    startDraft,
  } = useApp();
  const [panelOpen, setPanelOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const activeThread = threads.find(({ id }) => id === activeThreadId);
  const [text, setText] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages, busy]);
  async function send() {
    if (text.trim() && (await ask(text.trim()))) setText("");
  }
  return (
    <section className="chat-panel" aria-label={t(language, "chatPanel")}>
      <header>
        <h2>{t(language, "chatTitle")}</h2>
        <span className="caption">{t(language, "chatSubtitle")}</span>
      </header>
      <div className="thread-header">
        <button id="threads-toggle-btn" type="button" className="thread-trigger" aria-expanded={panelOpen} aria-controls="threads-panel" onClick={() => { setPanelOpen(!panelOpen); setRenaming(false); }}>
          <span className="thread-title">{activeThread?.title ?? t(language, "draftThread")}</span>
          <span className="thread-count">{threads.length}</span>
          <ChevronDown aria-hidden="true" />
        </button>
        {activeThread && <Button variant="ghost" aria-label={t(language, "renameThread")} disabled={busy} onClick={() => { setRenaming(!renaming); setPanelOpen(false); }}><Pencil aria-hidden="true" /></Button>}
        <Button id="new-chat-btn" variant="outline" aria-label={t(language, "newThread")} disabled={busy} onClick={() => void startDraft().then(() => { setText(""); setRenaming(false); setPanelOpen(false); })}>
          <Plus aria-hidden="true" />{t(language, "new")}
        </Button>
        {renaming && activeThread && <ThreadRenameForm key={activeThread.id} thread={activeThread} onClose={() => setRenaming(false)} />}
      </div>
      <ConversationPanel open={panelOpen} onClose={() => setPanelOpen(false)} />
      <div
        id="conversation"
        className="conversation"
        aria-live="polite"
        aria-relevant="additions"
      >
        {!messages.length && (
          <div id="welcome" className="welcome">
            <h2>RuneScribe</h2>
            <p>
              {t(language, "welcome")}
            </p>
            <div className="suggestions">
              {suggestions.map(([question, label]) => (
                <Button
                  variant="outline"
                  key={question}
                  onClick={() => setText(t(language, question))}
                >
                  {t(language, label)}
                </Button>
              ))}
            </div>
          </div>
        )}
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
        <ThinkingIndicator />
        <div ref={bottom} />
      </div>
      <p id="error" role="alert" className="error" hidden={!error}>
        {error}
      </p>
      <form
        id="chat-form"
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <label className="sr-only" htmlFor="message">
          {t(language, "chatLabel")}
        </label>
        <textarea
          id="message"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              void send();
            }
          }}
          maxLength={8000}
          placeholder={t(language, "chatPlaceholder")}
          required
        />
        <Button
          id="send"
          disabled={busy || !text.trim()}
          type="submit"
          aria-label={t(language, "sendMessage")}
        >
          <Send size={17} />
          <span>{t(language, "send")}</span>
        </Button>
      </form>
      <p className="composer-help">
        {t(language, "composerHelp")}
      </p>
    </section>
  );
}
