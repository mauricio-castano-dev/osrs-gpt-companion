import { useEffect, useRef, useState } from "react";
import { Pencil, Pin, Trash2 } from "lucide-react";
import { useApp } from "@/api/AppContext";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { relative } from "@/lib/format";
import type { Thread } from "@/types/osrs";

export function ThreadRenameForm({ thread, onClose }: { thread: Thread; onClose: () => void }) {
  const { language, busy, renameThread } = useApp();
  const [title, setTitle] = useState(thread.title);
  return <form className="thread-rename-form" onSubmit={(event) => {
    event.preventDefault();
    if (title.trim()) void renameThread(thread.id, title.trim()).then(onClose);
  }} onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } }}>
    <input autoFocus aria-label={t(language, "renamePlaceholder")} placeholder={t(language, "renamePlaceholder")} maxLength={120} required value={title} disabled={busy} onChange={(event) => setTitle(event.target.value)} />
    <Button type="submit" disabled={busy || !title.trim()}>{t(language, "saveChanges")}</Button>
    <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>{t(language, "cancel")}</Button>
  </form>;
}

export function ConversationPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { language, threads, activeThreadId, busy, selectThread, pinThread, deleteThread } = useApp();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) search.current?.focus();
    else { setEditing(null); setDeleting(null); }
  }, [open]);
  const filtered = threads.filter((thread) => `${thread.title} ${thread.last_message ?? ""}`.toLocaleLowerCase(language).includes(query.trim().toLocaleLowerCase(language)));
  return <section id="threads-panel" className="thread-panel" data-open={open} inert={!open} aria-hidden={!open} aria-label={t(language, "threadsPanel")} onKeyDown={(event) => {
    if (event.key === "Escape") { onClose(); document.getElementById("threads-toggle-btn")?.focus(); }
  }}>
    <div className="thread-panel-inner"><div className="thread-panel-content">
      <input ref={search} id="thread-search" type="search" maxLength={120} aria-label={t(language, "threadsSearch")} placeholder={t(language, "threadsSearch")} value={query} onChange={(event) => setQuery(event.target.value)} />
      {!filtered.length && <p className="thread-meta">{t(language, threads.length ? "threadsNoMatches" : "threadsEmpty")}</p>}
      {[true, false].map((pinned) => {
        const group = filtered.filter((thread) => !!thread.pinned === pinned);
        return group.length > 0 && <div key={String(pinned)}>
          <h3 className="thread-group-label">{t(language, pinned ? "threadsPinned" : "threadsRecent")}</h3>
          <ul className="thread-list">{group.map((thread) => <li key={thread.id} className={`thread-item${thread.id === activeThreadId ? " thread-item-active" : ""}${thread.pinned ? " thread-item-pinned" : ""}`}>
            <button type="button" className="thread-select" aria-current={thread.id === activeThreadId ? "true" : undefined} disabled={busy} onClick={() => void selectThread(thread.id).then(onClose)}>
              <span className="thread-title">{thread.title}</span>
              {thread.last_message && <span className="thread-preview">{thread.last_message}</span>}
              <span className="thread-meta">{t(language, "messagesCount", { count: thread.message_count ?? 0 })} · {relative(thread.updated_at, language)}</span>
            </button>
            <div className="thread-actions">
              <Button variant="ghost" disabled={busy} aria-label={t(language, thread.pinned ? "unpinThread" : "pinThread")} aria-pressed={!!thread.pinned} onClick={() => void pinThread(thread.id, !thread.pinned)}><Pin aria-hidden="true" /></Button>
              <Button variant="ghost" disabled={busy} aria-label={t(language, "renameThread")} onClick={() => { setEditing(thread.id); setDeleting(null); }}><Pencil aria-hidden="true" /></Button>
              <Button variant="ghost" disabled={busy} aria-label={t(language, "delete")} onClick={() => { setDeleting(thread.id); setEditing(null); }}><Trash2 aria-hidden="true" /></Button>
            </div>
            {editing === thread.id && <ThreadRenameForm thread={thread} onClose={() => setEditing(null)} />}
            {deleting === thread.id && <div className="thread-confirm">
              <p>{t(language, "confirmDeleteThread")}</p>
              <Button disabled={busy} onClick={() => void deleteThread(thread.id).then(() => setDeleting(null))}>{t(language, "confirmDelete")}</Button>
              <Button variant="ghost" disabled={busy} onClick={() => setDeleting(null)}>{t(language, "cancel")}</Button>
            </div>}
          </li>)}</ul>
        </div>;
      })}
    </div></div>
  </section>;
}
