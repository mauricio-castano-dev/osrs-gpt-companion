import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api, ApiError, errorText, type ChatEvent } from "./client";
import { LANGUAGES, type Language } from "@/lib/i18n";
import * as client from "./client";
import type {
  ChatReply,
  Message,
  Model,
  StateFileCandidate,
  StateFilesResponse,
  Status,
  Thread,
  WindowState,
} from "@/types/osrs";
interface Conversations {
  threads?: Thread[];
  active_id?: number | null;
  messages?: Message[];
}
interface State {
  status: Status | null;
  connected: boolean;
  busy: boolean;
  language: Language;
  changeLanguage: (language: Language) => Promise<void>;
  error: string;
  setError: (s: string) => void;
  models: Model[];
  stateFiles: StateFileCandidate[];
  stateFileError: string;
  switchStateFile: (path: string) => Promise<boolean>;
  messages: Message[];
  threads: Thread[];
  activeThreadId: number | null;
  startDraft: () => Promise<void>;
  renameThread: (id: number, title: string) => Promise<void>;
  pinThread: (id: number, pinned: boolean) => Promise<void>;
  createThread: () => Promise<void>;
  selectThread: (id: number) => Promise<void>;
  deleteThread: (id: number) => Promise<void>;
  ask: (text: string) => Promise<boolean>;
  changeModel: (slug: string) => Promise<void>;
  notesRevision: number;
  refreshAfterImport: () => Promise<void>;
  windowPending: boolean;
  toggleAlwaysOnTop: () => Promise<void>;
  toggleWindowMode: () => Promise<void>;
}
const Context = createContext<State | null>(null);
export function AppProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status | null>(null),
    [connected, setConnected] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [models, setModels] = useState<Model[]>([]),
    [stateFiles, setStateFiles] = useState<StateFileCandidate[]>([]),
    [stateFileError, setStateFileError] = useState(""),
    [messages, setMessages] = useState<Message[]>([]),
    [threads, setThreads] = useState<Thread[]>([]),
    [activeThreadId, setActiveThreadId] = useState<number | null>(null),
    [hydrating, setHydrating] = useState(true),
    [notesRevision, setNotes] = useState(0),
    [windowPending, setWindowPending] = useState(false);
  const pendingRef = useRef(false),
    id = useRef(0),
    windowRequest = useRef(false),
    windowRevision = useRef(0),
    languageRevision = useRef(0),
    stateFileRevision = useRef(0),
    streamedTools = useRef<Status["active_tools"]>(undefined);
  const language = LANGUAGES.find((value) => value === status?.language) ?? "es";
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  useEffect(() => {
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      let fast = pendingRef.current;
      const revision = windowRevision.current;
      const localeRevision = languageRevision.current;
      const fileRevision = stateFileRevision.current;
      try {
        const value = await api<Status>("/api/status", undefined, abort.signal);
        if (!abort.signal.aborted && fileRevision === stateFileRevision.current) {
          setStatus((previous) => ({
            ...value,
            window: revision === windowRevision.current ? value.window : previous?.window || value.window,
            language: localeRevision === languageRevision.current ? value.language : previous?.language,
            active_tools: streamedTools.current ?? value.active_tools,
          }));
          setConnected(true);
          fast ||= !!value.busy;
        }
      } catch {
        if (!abort.signal.aborted && fileRevision === stateFileRevision.current)
          setConnected(false);
      }
      if (!abort.signal.aborted) timer = setTimeout(poll, fast ? 600 : 3000);
    }
    void poll();
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [pending]);
  useEffect(() => {
    const abort = new AbortController();
    const revision = stateFileRevision.current;
    api<Partial<StateFilesResponse>>("/api/state-files", undefined, abort.signal)
      .then(({ candidates }) => {
        if (!abort.signal.aborted && revision === stateFileRevision.current)
          setStateFiles(candidates ?? []);
      })
      .catch(() => {});
    return () => abort.abort();
  }, []);
  useEffect(() => {
    const abort = new AbortController();
    api<{ models: Model[] }>("/api/models", undefined, abort.signal)
      .then((data) => {
        if (!abort.signal.aborted) setModels(data.models);
      })
      .catch(() => {});
    return () => abort.abort();
  }, []);
  useEffect(() => {
    const abort = new AbortController();
    api<Conversations>("/api/conversations", undefined, abort.signal)
      .then((data) => {
        if (!abort.signal.aborted) applyConversations(data);
      })
      .catch((err) => {
        if (!abort.signal.aborted) setError(errorText(err));
      })
      .finally(() => {
        if (!abort.signal.aborted) setHydrating(false);
      });
    return () => abort.abort();
  }, []);
  const busy = hydrating || pending || !!status?.busy;
  async function switchStateFile(path: string) {
    if (busy || pendingRef.current) return false;
    pendingRef.current = true;
    setPending(true);
    setStateFileError("");
    try {
      const files = await api<StateFilesResponse>("/api/state-files/select", { path });
      stateFileRevision.current++;
      setStateFiles(files.candidates);
      const revision = windowRevision.current;
      const value = await api<Status>("/api/status");
      setStatus((previous) => ({
        ...value,
        window: revision === windowRevision.current ? value.window : previous?.window || value.window,
      }));
      setConnected(true);
      return true;
    } catch (err) {
      setStateFileError(errorText(err));
      return false;
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }
  function applyConversations(data: Conversations) {
    setThreads(data.threads ?? []);
    setActiveThreadId(data.active_id ?? null);
    setMessages(data.messages ?? []);
  }
  async function refreshAfterImport() {
    setNotes((n) => n + 1);
    try {
      applyConversations(await api<Conversations>("/api/conversations"));
    } catch (err) {
      setError(errorText(err));
    }
  }
  async function updateConversations(path: string, body: { id?: number; title?: string; pinned?: boolean }) {
    if (busy || pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setError("");
    try {
      applyConversations(await api<Conversations>(path, body));
    } catch (err) {
      setError(errorText(err));
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }
  const startDraft = () => updateConversations("/api/conversations/draft", {});
  const renameThread = (id: number, title: string) => updateConversations("/api/conversations/rename", { id, title });
  const pinThread = (id: number, pinned: boolean) => updateConversations("/api/conversations/pin", { id, pinned });
  const createThread = () => updateConversations("/api/conversations", {});
  const selectThread = (id: number) =>
    updateConversations("/api/conversations/select", { id });
  const deleteThread = (id: number) =>
    updateConversations("/api/conversations/delete", { id });
  async function ask(text: string) {
    if (busy || pendingRef.current) return false;
    pendingRef.current = true;
    setPending(true);
    setError("");
    const userId = --id.current;
    const assistantId = --id.current;
    if (text !== "/limpiar")
      setMessages((old) => [
        ...old,
        { id: userId, role: "user", content: text },
      ]);
    try {
      let streamedReply: ChatReply | undefined;
      let receivedEvent = false;
      if (text !== "/limpiar" && Object.hasOwn(client, "apiStream") && typeof client.apiStream === "function") {
        try {
          await client.apiStream("/api/chat/stream", { message: text }, (event: ChatEvent) => {
            receivedEvent = true;
            switch (event.type) {
              case "delta":
                setMessages((old) => {
                  const draft = old.find(({ id }) => id === assistantId);
                  return draft
                    ? old.map((message) => message === draft ? { ...draft, content: draft.content + event.text } : message)
                    : [...old, { id: assistantId, role: "assistant", content: event.text }];
                });
                break;
              case "tool": {
                const active_tools = [...(streamedTools.current ?? []), { name: event.name, ok: event.ok }];
                streamedTools.current = active_tools;
                setStatus((old) => old ? { ...old, active_tools } : old);
                break;
              }
              case "done":
                streamedReply = event;
                break;
              case "error":
                throw new Error(event.error);
            }
          });
          if (!streamedReply) throw new Error("La respuesta se interrumpió.");
        } catch (err) {
          if (receivedEvent || !(err instanceof ApiError && err.status === 404)) throw err;
        }
      }
      const reply = streamedReply ?? await api<ChatReply>("/api/chat", { message: text });
      if (reply.thread_id !== undefined) setActiveThreadId(reply.thread_id);
      if (reply.thread) {
        const thread = reply.thread;
        setThreads((old) => [thread, ...old.filter(({ id }) => id !== thread.id)].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updated_at.localeCompare(a.updated_at) || b.id - a.id).slice(0, 30));
      }
      if (text === "/limpiar") {
        setMessages([]);
        setThreads((old) => {
          const thread = old.find(({ id }) => id === reply.thread_id);
          return thread
            ? old.map((item) => item.id === thread.id ? { ...item, message_count: 0, last_message: "" } : item)
            : old;
        });
      } else {
        const assistant: Message = {
          id: assistantId,
          role: "assistant",
          content: reply.reply,
          tools_used: reply.tools_used,
          metrics: reply.metrics,
          thread_id: reply.thread_id,
          lastUpdated: reply.lastUpdated,
          freshness: reply.freshness,
        };
        setMessages((old) => [...old.filter(({ id }) => id !== assistantId), assistant].slice(-60));
      }
      setNotes((n) => n + 1);
      setStatus((old) =>
        old ? { ...old, busy: false, active_tools: [], lastUpdated: reply.lastUpdated ?? old.lastUpdated, freshness: reply.freshness ?? old.freshness } : old,
      );
      return true;
    } catch (err) {
      setMessages((old) => old.filter(({ id }) => id !== userId && id !== assistantId));
      setError(errorText(err));
      return false;
    } finally {
      if (streamedTools.current) {
        streamedTools.current = undefined;
        setStatus((old) => old ? { ...old, active_tools: [] } : old);
      }
      pendingRef.current = false;
      setPending(false);
    }
  }
  async function changeLanguage(language: Language) {
    if (busy || pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    try {
      const result = await api<{ language: Language }>("/api/language", { language });
      languageRevision.current++;
      setStatus((old) => old ? { ...old, language: result.language } : old);
      setError("");
    } catch (err) {
      setError(errorText(err));
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }
  async function changeModel(model: string) {
    if (busy) return;
    try {
      await api("/api/model", { model });
      setStatus((old) => (old ? { ...old, model } : old));
      setError("");
    } catch (err) {
      setError(errorText(err));
    }
  }
  async function updateWindow(data: Partial<WindowState>) {
    if (windowRequest.current || !status?.window?.native) return;
    windowRequest.current = true;
    windowRevision.current++;
    setWindowPending(true);
    try {
      const result = await api<{ window: WindowState }>("/api/window", data);
      windowRevision.current++;
      setStatus((previous) =>
        previous ? { ...previous, window: result.window } : previous,
      );
      setError("");
    } catch (err) {
      setError(errorText(err));
    } finally {
      windowRequest.current = false;
      setWindowPending(false);
    }
  }
  const toggleAlwaysOnTop = () =>
    updateWindow({ always_on_top: !status?.window?.always_on_top });
  const toggleWindowMode = () =>
    updateWindow({
      mode: status?.window?.mode === "wide" ? "compact" : "wide",
    });
  return (
    <Context.Provider
      value={{
        status,
        connected,
        busy,
        language,
        changeLanguage,
        error,
        setError,
        models,
        stateFiles,
        stateFileError,
        switchStateFile,
        messages,
        threads,
        activeThreadId,
        startDraft,
        renameThread,
        pinThread,
        createThread,
        selectThread,
        deleteThread,
        ask,
        changeModel,
        notesRevision,
        refreshAfterImport,
        windowPending,
        toggleAlwaysOnTop,
        toggleWindowMode,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useApp() {
  const value = useContext(Context);
  if (!value) throw new Error("AppProvider requerido");
  return value;
}

export function useLanguage(): Language {
  return useContext(Context)?.language ?? "es";
}
