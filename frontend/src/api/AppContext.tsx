import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api, errorText } from "./client";
import type {
  ChatReply,
  Message,
  Model,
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
  error: string;
  setError: (s: string) => void;
  models: Model[];
  messages: Message[];
  threads: Thread[];
  activeThreadId: number | null;
  createThread: () => Promise<void>;
  selectThread: (id: number) => Promise<void>;
  deleteThread: (id: number) => Promise<void>;
  ask: (text: string) => Promise<boolean>;
  changeModel: (slug: string) => Promise<void>;
  notesRevision: number;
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
    [messages, setMessages] = useState<Message[]>([]),
    [threads, setThreads] = useState<Thread[]>([]),
    [activeThreadId, setActiveThreadId] = useState<number | null>(null),
    [hydrating, setHydrating] = useState(true),
    [notesRevision, setNotes] = useState(0),
    [windowPending, setWindowPending] = useState(false);
  const pendingRef = useRef(false),
    id = useRef(0),
    windowRequest = useRef(false),
    windowRevision = useRef(0);
  useEffect(() => {
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      let fast = pendingRef.current;
      const revision = windowRevision.current;
      try {
        const value = await api<Status>("/api/status", undefined, abort.signal);
        if (abort.signal.aborted) return;
        setStatus((previous) =>
          revision === windowRevision.current
            ? value
            : { ...value, window: previous?.window || value.window },
        );
        setConnected(true);
        fast ||= !!value.busy;
      } catch {
        if (!abort.signal.aborted) setConnected(false);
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
  function applyConversations(data: Conversations) {
    setThreads(data.threads ?? []);
    setActiveThreadId(data.active_id ?? null);
    setMessages(data.messages ?? []);
  }
  async function updateConversations(path: string, body: { id?: number }) {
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
    if (text !== "/limpiar")
      setMessages((old) => [
        ...old,
        { id: userId, role: "user", content: text },
      ]);
    try {
      const reply = await api<ChatReply>("/api/chat", { message: text });
      if (reply.thread_id !== undefined) setActiveThreadId(reply.thread_id);
      if (reply.thread) {
        const thread = reply.thread;
        setThreads((old) => [thread, ...old.filter(({ id }) => id !== thread.id)].slice(0, 30));
      }
      if (text === "/limpiar") {
        setMessages([]);
        setThreads((old) => {
          const thread = old.find(({ id }) => id === reply.thread_id);
          return thread
            ? [{ ...thread, message_count: 0 }, ...old.filter(({ id }) => id !== thread.id)]
            : old;
        });
      } else {
        const assistant: Message = {
          id: --id.current,
          role: "assistant",
          content: reply.reply,
          tools_used: reply.tools_used,
          metrics: reply.metrics,
          thread_id: reply.thread_id,
          lastUpdated: reply.lastUpdated,
          freshness: reply.freshness,
        };
        setMessages((old) => [...old, assistant].slice(-60));
      }
      setNotes((n) => n + 1);
      setStatus((old) =>
        old ? { ...old, busy: false, active_tools: [] } : old,
      );
      return true;
    } catch (err) {
      setMessages((old) => old.filter(({ id }) => id !== userId));
      setError(errorText(err));
      return false;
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
        error,
        setError,
        models,
        messages,
        threads,
        activeThreadId,
        createThread,
        selectThread,
        deleteThread,
        ask,
        changeModel,
        notesRevision,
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
