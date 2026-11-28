import type { ChatReply, ToolUse } from "@/types/osrs";

export type ChatEvent =
  | { type: "delta"; text: string }
  | ({ type: "tool" } & ToolUse)
  | ({ type: "done" } & ChatReply)
  | { type: "error"; error: string };

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  if (!path.startsWith("/api/")) throw new Error("Ruta local no válida.");
  const token =
    typeof document === "undefined"
      ? ""
      : document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
          ?.content || "";
  const response = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    cache: "no-store",
    signal,
    headers:
      body === undefined
        ? {}
        : { "Content-Type": "application/json", "X-CSRF-Token": token },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data: unknown = await response.json();
  if (!response.ok)
    throw new ApiError(
      typeof data === "object" && data && "error" in data
        ? String(data.error)
        : "No se pudo completar la petición.",
      response.status,
    );
  return data as T;
}
export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "No se pudo completar la petición.";

export async function apiStream(
  path: string,
  body: unknown,
  onEvent: (event: ChatEvent) => void,
  signal?: AbortSignal,
) {
  if (!path.startsWith("/api/")) throw new Error("Ruta local no válida.");
  const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? "";
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      signal,
      headers: {
        Accept: "text/event-stream",
        "Content-Type": "application/json",
        "X-CSRF-Token": token,
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    // Node's native fetch cannot resolve browser-relative URLs.
    if (error instanceof TypeError && error.cause instanceof TypeError &&
        "code" in error.cause && error.cause.code === "ERR_INVALID_URL") {
      throw new ApiError("Streaming no disponible.", 404);
    }
    throw error;
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(data?.error || "No se pudo completar la petición.", response.status);
  }
  if (!response.body || !/^text\/event-stream\b/i.test(response.headers.get("content-type") ?? "")) {
    throw new Error("Respuesta de streaming no válida.");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let boundary: RegExpExecArray | null;
      while ((boundary = /\r?\n\r?\n/.exec(buffer))) {
        const data = buffer.slice(0, boundary.index).split(/\r?\n/)
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).replace(/^ /, ""))
          .join("\n");
        buffer = buffer.slice(boundary.index + boundary[0].length);
        if (!data) continue;
        const event: ChatEvent = JSON.parse(data);
        onEvent(event);
        if (event.type === "done" || event.type === "error") return;
      }
      if (done) throw new Error("La respuesta se interrumpió.");
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
