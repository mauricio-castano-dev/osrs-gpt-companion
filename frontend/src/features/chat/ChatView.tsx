import { t } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { Plus, Send, Trash2 } from "lucide-react";
import { useApp } from "@/api/AppContext";
import { Button } from "@/components/ui/button";
import { MessageBubble } from "./MessageBubble";
import { ThinkingIndicator } from "./ThinkingIndicator";
const suggestions = [
  ["goalQuestion", "goalSuggestion"],
  ["farmingQuestion", "farmingSuggestion"],
  ["capeQuestion", "capeSuggestion"],
] as const;
export function ChatView() {
  const {
    language,
    messages, ask, busy, error, threads, activeThreadId,
    createThread, selectThread, deleteThread,
  } = useApp();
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
      <div className="thread-bar">
        <select
          aria-label={t(language, "selectThread")}
          value={activeThreadId ?? ""}
          disabled={busy || !threads.length}
          onChange={(e) => void selectThread(Number(e.target.value))}
        >
          {activeThreadId === null && (
            <option value="" disabled>{t(language, "noThread")}</option>
          )}
          {threads.map(({ id, title }) => (
            <option key={id} value={id}>{title}</option>
          ))}
        </select>
        <Button
          variant="outline"
          aria-label={t(language, "newThread")}
          disabled={busy}
          onClick={() => void createThread()}
        >
          <Plus aria-hidden="true" />
          {t(language, "new")}
        </Button>
        <Button
          variant="outline"
          aria-label={t(language, "deleteThread")}
          disabled={busy || activeThreadId === null}
          onClick={() => {
            if (activeThreadId !== null) void deleteThread(activeThreadId);
          }}
        >
          <Trash2 aria-hidden="true" />
          {t(language, "delete")}
        </Button>
      </div>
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
