import { t } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { api, errorText } from "@/api/client";
import { useApp } from "@/api/AppContext";
import { useQuery } from "@/hooks/useQuery";
import { useDebounce } from "@/hooks/useDebounce";
import { Section } from "@/components/ui/section";
import { Button } from "@/components/ui/button";
import type { Memory } from "@/types/osrs";
export function NotesSheet({ onCount }: { onCount?: (count: number) => void }) {
  const { language, busy, notesRevision } = useApp();
  const [topic, setTopic] = useState(""),
    [text, setText] = useState(""),
    [search, setSearch] = useState(""),
    [revision, setRevision] = useState(0),
    [saving, setSaving] = useState(false),
    [feedback, setFeedback] = useState(""),
    [failure, setFailure] = useState(""),
    [draft, setDraft] = useState<Memory | null>(null);
  const q = useDebounce(search.trim());
  const { data, error, loading } = useQuery<{ memories: Memory[] }>(
    "/api/memories" + (q ? "?q=" + encodeURIComponent(q) : ""),
    revision + notesRevision,
  );
  useEffect(() => {
    if (data) onCount?.(data.memories.length);
  }, [data, onCount]);
  async function save() {
    if (busy || saving) return;
    setSaving(true);
    setFailure("");
    setFeedback("");
    const draft = { tema: topic, contenido: text };
    try {
      const value = await api<{ duplicate?: boolean }>("/api/memories", draft);
      setTopic((old) => (old === draft.tema ? "" : old));
      setText((old) => (old === draft.contenido ? "" : old));
      setFeedback(
        value.duplicate ? t(language, "duplicateNote") : t(language, "savedNote"),
      );
      setRevision((n) => n + 1);
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  }
  async function saveEdit() {
    if (!draft || busy || saving) return;
    const { id, tema, contenido } = draft;
    setSaving(true);
    setFailure("");
    setFeedback("");
    try {
      const result = await api<{ updated: boolean; duplicate?: boolean }>(
        "/api/memories/update",
        { id, tema, contenido },
      );
      if (result.duplicate) {
        setFailure(t(language, "duplicateEdit"));
      } else if (result.updated) {
        setDraft(null);
        setFeedback(t(language, "savedChanges"));
        setRevision((n) => n + 1);
      } else {
        setDraft(null);
        setFailure(t(language, "missingNote"));
        setRevision((n) => n + 1);
      }
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setSaving(false);
    }
  }
  async function remove(id: number) {
    try {
      await api("/api/memories/delete", { id });
      setRevision((n) => n + 1);
    } catch (err) {
      setFailure(errorText(err));
    }
  }
  return (
    <Section title={t(language, "notesTitle", { count: data?.memories.length || 0 })} icon="memory" collapsible open className="notes-sheet">
      <p className="muted">
        {t(language, "notesDescription")}
      </p>
      <form
        id="memory-form"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label className="sr-only" htmlFor="memory-topic">
          {t(language, "noteTopic")}
        </label>
        <input
          id="memory-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          maxLength={200}
          placeholder={t(language, "noteTopicPlaceholder")}
          required
        />
        <label className="sr-only" htmlFor="memory-text">
          {t(language, "noteContent")}
        </label>
        <textarea
          id="memory-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={8000}
          placeholder={t(language, "notePlaceholder")}
          required
        />
        <Button id="memory-save" disabled={busy || saving} type="submit">
          {saving ? t(language, "saving") : t(language, "saveNote")}
        </Button>
      </form>
      <p role="status" className="muted">
        {feedback}
      </p>
      <label className="sr-only" htmlFor="memory-search">
        {t(language, "searchNotes")}
      </label>
      <input
        id="memory-search"
        type="search"
        maxLength={300}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t(language, "filterNotes")}
      />
      {(failure || error) && <p role="alert">{failure || error}</p>}
      <div id="memories">
        {loading ? (
          <p>{t(language, "searching")}</p>
        ) : (
          data?.memories.map((note) => (
            <article className="memory-card" key={note.id}>
              <div>
                <strong>{note.tema}</strong>
                <p>{note.contenido}</p>
                <small>{t(language, "noteId", { id: note.id })}</small>
                {draft?.id === note.id && (
                  <form
                    className="memory-edit-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveEdit();
                    }}
                  >
                    <input
                      aria-label={t(language, "editNoteTopic")}
                      value={draft.tema}
                      onChange={(e) => setDraft({ ...draft, tema: e.target.value })}
                      maxLength={200}
                      disabled={saving}
                      required
                    />
                    <textarea
                      aria-label={t(language, "editNoteContent")}
                      value={draft.contenido}
                      onChange={(e) => setDraft({ ...draft, contenido: e.target.value })}
                      maxLength={8000}
                      disabled={saving}
                      required
                    />
                    <div className="memory-actions">
                      <Button type="submit" disabled={busy || saving}>{t(language, "saveChanges")}</Button>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={saving}
                        onClick={() => {
                          setDraft(null);
                          setFailure("");
                        }}
                      >
                        {t(language, "cancel")}
                      </Button>
                    </div>
                  </form>
                )}
              </div>
              <div className="memory-actions">
                <Button
                  aria-label={t(language, "editNote", { id: note.id, topic: note.tema })}
                  variant="ghost"
                  disabled={busy || saving}
                  onClick={() => {
                    setDraft(note);
                    setFailure("");
                    setFeedback("");
                  }}
                >
                  <Pencil aria-hidden="true" />
                  {t(language, "edit")}
                </Button>
                <Button
                  aria-label={t(language, "forgetNote", { id: note.id, topic: note.tema })}
                variant="ghost"
                disabled={busy || saving}
                onClick={() => void remove(note.id)}
              >
                ✕
                </Button>
              </div>
            </article>
          ))
        )}
        {!loading && data && !data.memories.length && (
          <p className="muted">
            {q
              ? t(language, "noSearchNotes")
              : t(language, "noNotes")}
          </p>
        )}
      </div>
    </Section>
  );
}
