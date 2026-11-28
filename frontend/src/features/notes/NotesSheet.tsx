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
  const { busy, notesRevision } = useApp();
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
        value.duplicate ? "La nota ya estaba guardada." : "Nota guardada.",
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
        setFailure("Ya existe otra nota con ese tema y contenido.");
      } else if (result.updated) {
        setDraft(null);
        setFeedback("Cambios guardados.");
        setRevision((n) => n + 1);
      } else {
        setDraft(null);
        setFailure("La nota ya no está disponible.");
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
    <Section title={`Notas y objetivos (${data?.memories.length || 0})`} icon="memory" collapsible open className="notes-sheet">
      <p className="muted">
        Objetivos, bloqueos y notas de la cuenta guardados localmente en tu equipo.
      </p>
      <form
        id="memory-form"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label className="sr-only" htmlFor="memory-topic">
          Tema de la nota
        </label>
        <input
          id="memory-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          maxLength={200}
          placeholder="Tema de la nota…"
          required
        />
        <label className="sr-only" htmlFor="memory-text">
          Contenido de la nota
        </label>
        <textarea
          id="memory-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={8000}
          placeholder="Escribe una nota u objetivo…"
          required
        />
        <Button id="memory-save" disabled={busy || saving} type="submit">
          {saving ? "Guardando…" : "Guardar nota"}
        </Button>
      </form>
      <p role="status" className="muted">
        {feedback}
      </p>
      <label className="sr-only" htmlFor="memory-search">
        Buscar notas guardadas
      </label>
      <input
        id="memory-search"
        type="search"
        maxLength={300}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Filtrar notas guardadas…"
      />
      {(failure || error) && <p role="alert">{failure || error}</p>}
      <div id="memories">
        {loading ? (
          <p>Buscando…</p>
        ) : (
          data?.memories.map((note) => (
            <article className="memory-card" key={note.id}>
              <div>
                <strong>{note.tema}</strong>
                <p>{note.contenido}</p>
                <small>MEMORIA #{note.id}</small>
                {draft?.id === note.id && (
                  <form
                    className="memory-edit-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveEdit();
                    }}
                  >
                    <input
                      aria-label="Editar tema de la nota"
                      value={draft.tema}
                      onChange={(e) => setDraft({ ...draft, tema: e.target.value })}
                      maxLength={200}
                      disabled={saving}
                      required
                    />
                    <textarea
                      aria-label="Editar contenido de la nota"
                      value={draft.contenido}
                      onChange={(e) => setDraft({ ...draft, contenido: e.target.value })}
                      maxLength={8000}
                      disabled={saving}
                      required
                    />
                    <div className="memory-actions">
                      <Button type="submit" disabled={busy || saving}>Guardar cambios</Button>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={saving}
                        onClick={() => {
                          setDraft(null);
                          setFailure("");
                        }}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </form>
                )}
              </div>
              <div className="memory-actions">
                <Button
                  aria-label={`Editar memoria ${note.id}: ${note.tema}`}
                  variant="ghost"
                  disabled={busy || saving}
                  onClick={() => {
                    setDraft(note);
                    setFailure("");
                    setFeedback("");
                  }}
                >
                  <Pencil aria-hidden="true" />
                  Editar
                </Button>
                <Button
                aria-label={`Olvidar memoria ${note.id}: ${note.tema}`}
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
              ? "Sin notas para esa búsqueda."
              : "No hay notas guardadas todavía."}
          </p>
        )}
      </div>
    </Section>
  );
}
