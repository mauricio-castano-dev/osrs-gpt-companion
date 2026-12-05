import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { App } from "@/components/layout/AppShell";
import { ItemIcon } from "@/components/ui/item-icon";
import { GearAndSlayer } from "@/features/progress/GearAndSlayer";
import { BankDrawer } from "@/features/progress/BankDrawer";
import { MessageBubble } from "@/features/chat/MessageBubble";
import { DirectOracle } from "@/features/oracle/DirectOracle";
import { MarketPanel } from "@/features/oracle/MarketPanel";
import { SessionProgressCard } from "@/features/character/SessionProgressCard";
import { AppProvider } from "@/api/AppContext";
import { countdown } from "@/lib/format";
import { cachedProgress } from "@/features/progress/cache";
import { api } from "@/api/client";
import type {
  AlchResponse, EvaluatedGoal, GoalsResponse, SessionProgress, Status, WatchlistItem, WindowState,
} from "@/types/osrs";
vi.mock("@/api/client", async (original) => ({
  ...(await original<typeof import("@/api/client")>()),
  api: vi.fn(),
}));

it("renders local item icons across item views and handles invalid IDs and failed loads", async () => {
  const fallback = vi.mocked(api).getMockImplementation()!;
  vi.mocked(api).mockImplementation(async (path, body, signal) => {
    if (path === "/api/status") return { ...status, items: { ok: true,
      equipment: { WEAPON: { itemId: 1333, name: "Example weapon" } },
      grandExchange: [{ itemId: 1333, name: "Example offer", state: "BUYING" }],
    } } as never;
    if (path.startsWith("/api/bank")) return { ok: true,
      bank: { items: [{ itemId: 1333, name: "Example bank item" }], total_matches: 1 },
      inventory: [{ itemId: 1333, name: "Example inventory item" }],
    } as never;
    if (path.startsWith("/api/ge?")) return { ok: true,
      matches: [{ id: 1333, name: "Example GE item" }],
    } as never;
    if (path === "/api/watchlist") return { refreshed: false,
      items: [{ id: 1, item_id: 1333, item_name: "Example watched item", target_buy: null, target_sell: null }],
    } as never;
    if (path.startsWith("/api/alch?")) {
      const data = await fallback(path, body, signal) as AlchResponse;
      return { ...data, matches: data.matches.map((item) => ({ ...item, id: 1333 })) } as never;
    }
    return fallback(path, body, signal);
  });
  const view = render(<AppProvider><GearAndSlayer /><DirectOracle /><MarketPanel /></AppProvider>);
  await waitFor(() => expect(view.container.querySelector("#equipment img")).not.toBeNull());
  fireEvent.change(screen.getByLabelText("Consultar Grand Exchange u OSRS Wiki"), { target: { value: "Example" } });
  fireEvent.submit(view.container.querySelector("#oracle-form")!);
  fireEvent.change(screen.getByLabelText("Objeto para High Alch"), { target: { value: "Example" } });
  fireEvent.submit(view.container.querySelector("#alch-form")!);
  for (const selector of ["#equipment", "#ge-offers", "#oracle-results", "#watchlist-list", "#alch-results"]) {
    await waitFor(() => expect(view.container.querySelector(`${selector} img`)).not.toBeNull());
    const img = view.container.querySelector(`${selector} img`)!;
    expect(img).toHaveAttribute("src", "/api/item-icon/1333");
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveClass("item-icon");
    expect(img).not.toHaveAttribute("style");
    fireEvent.error(img);
    expect(view.container.querySelector(`${selector} img`)).toBeNull();
  }
  expect(view.container.querySelector("#equipment .game-icon")).not.toBeNull();
  view.unmount();
  const bank = render(<AppProvider><BankDrawer open onOpenChange={() => {}} /></AppProvider>);
  fireEvent.change(await screen.findByRole("searchbox"), { target: { value: "Example" } });
  await screen.findByText("Example inventory item");
  const bankImages = document.querySelectorAll("#bank-results img");
  expect(bankImages).toHaveLength(2);
  for (const img of bankImages) {
    expect(img).toHaveAttribute("src", "/api/item-icon/1333");
    fireEvent.error(img);
  }
  expect(document.querySelector("#bank-results img")).toBeNull();
  expect(screen.getByText("Example bank item")).toBeInTheDocument();
  bank.unmount();
  const icon = render(<ItemIcon itemId={1333} fallback={<span>Fallback</span>} />);
  fireEvent.error(icon.container.querySelector("img")!);
  expect(screen.getByText("Fallback")).toBeInTheDocument();
  icon.rerender(<ItemIcon itemId={1334} />);
  expect(icon.container.querySelector("img")).toHaveAttribute("src", "/api/item-icon/1334");
  icon.rerender(<ItemIcon itemId={1333} />);
  expect(icon.container.querySelector("img")).not.toBeNull();
  for (const id of [0, -1, 100000, 1.5, NaN, Infinity, null, undefined]) {
    icon.rerender(<ItemIcon itemId={id} />);
    expect(icon.container).toBeEmptyDOMElement();
  }
  expect(vi.mocked(api).mock.calls.some(([path]) => path.startsWith("/api/chat"))).toBe(false);
});

it("links the SVG and ICO application favicons", () => {
  const html = readFileSync(resolve("index.html"), "utf8");
  const doc = new DOMParser().parseFromString(html, "text/html");
  expect(doc.querySelector('head link[rel="icon"][href="/icon.svg"]')?.getAttribute("type")).toBe("image/svg+xml");
  expect(doc.querySelector('head link[rel="icon"][href="/favicon.ico"]')?.getAttribute("type")).toBe("image/x-icon");
});
const status: Status = {
  stats: {
    ok: true,
    player: { username: "Example Player" },
    skills: { ATTACK: 99 },
    timers: {
      farming: [
        { type: "HERB", crop: "Example herb", state: "GROWING" },
        { crop: "Magic tree", state: "GROWING" },
        { patch: "Allotment", crop: "Example allotment", state: "GROWING" },
      ],
      birdhouses: [{ house: "Example birdhouse", state: "GROWING" }],
    },
    dailies: { herbBoxes: { unlocked: true, claimed: false } },
  },
  items: { ok: true },
  quests: {
    ok: true,
    quests: [{ name: "Example quest", state: "IN_PROGRESS" }],
    truncated: true,
  },
  model: "demo",
  state_file: "ExamplePlayer.json",
  busy: false,
};
const presetGoal: EvaluatedGoal = {
  id: 1, kind: "preset", preset_key: "dragon_slayer_ii", category: "quest",
  title: "Dragon Slayer II", skill_name: null, target_level: null,
  completed: false, progress_pct: 50, met_count: 1, total_count: 2,
  requirements: [
    { type: "skill", skill: "Magic", current: 75, target: 75, missing: 0, met: true },
    { type: "quest", quest: "Dream Mentor", state: "NOT_STARTED", met: false },
  ],
};
const skillGoal: EvaluatedGoal = {
  id: 2, kind: "skill", preset_key: null, category: "skill",
  title: "Slayer 83", skill_name: "Slayer", target_level: 83,
  completed: false, progress_pct: 84, met_count: 0, total_count: 1,
  requirements: [
    { type: "skill", skill: "Slayer", current: 70, target: 83, missing: 13, met: false },
  ],
};
const emptySession: SessionProgress = {
  available: true, state_file: status.state_file, username: "Example Player",
  started_at: "2026-12-02T12:00:00Z", elapsed_seconds: 0, total_xp_gained: 0,
  xp_per_hour: 0, levels_gained: 0, gp_delta: 0, quest_points_gained: 0,
  skill_deltas: [], kill_deltas: [],
};

beforeEach(() => {
  localStorage.removeItem("runescribe.run_alerts");
  let goals: GoalsResponse = {
    available: true, goals: [], skills: ["Slayer"],
    presets: [{
      key: "dragon_slayer_ii", title: "Dragon Slayer II", category: "quest",
      summary_counts: { skills: 1, quests: 1, qp: null, diary: false },
    }],
  };
  let nativeWindow: WindowState = {
    native: true,
    always_on_top: false,
    mode: "compact",
    width: 440,
    height: 860,
  };
  let session: SessionProgress = {
    ...emptySession, elapsed_seconds: 1800, total_xp_gained: 150, xp_per_hour: 300,
    levels_gained: 1, gp_delta: -250, quest_points_gained: 2,
    skill_deltas: [{ skill: "Magic", xp_gained: 150, level_delta: 1, xp_per_hour: 300 }],
    kill_deltas: [{ boss: "Example boss", gained: 2, current: 4 }],
  };
  let watched: WatchlistItem[] = [];
  const prices = { high: 120, low: 100, highTime: null, lowTime: null, limit: 100, highalch: 400 };
  vi.mocked(api).mockReset();
  vi.mocked(api).mockImplementation(async (path, body) => {
    if (path === "/api/session") return session as never;
    if (path === "/api/session/reset") {
      session = emptySession;
      return session as never;
    }
    if (path === "/api/watchlist") {
      if (!body) return { refreshed: false, nature_rune_cost: null, items: watched } as never;
      const item = body as Pick<WatchlistItem, "item_name" | "target_buy" | "target_sell">;
      watched = [{
        ...item, id: 1, created_at: "2026-12-02T12:00:00Z", high: null, low: null,
        highTime: null, lowTime: null, limit: null, highalch: null, ge_tax: null,
        net_margin: null, alch_profit: null, buy_alert: false, sell_alert: false,
      }];
      return { saved: true, id: 1, refreshed: false, nature_rune_cost: null, items: watched } as never;
    }
    if (path === "/api/watchlist?refresh=1") {
      return {
        refreshed: true, nature_rune_cost: 80,
        items: watched.map((item) => ({
          ...item, ...prices, ge_tax: 2, net_margin: 18, alch_profit: 200,
          buy_alert: true, sell_alert: true,
        })),
      } as never;
    }
    if (path === "/api/watchlist/delete") {
      watched = [];
      return { deleted: true, id: 1, refreshed: false, nature_rune_cost: null, items: watched } as never;
    }
    if (path.startsWith("/api/alch?")) {
      const response: AlchResponse = {
        ok: true, nature_rune_cost: 80, nature_rune_source: "override", casts_per_hour: 1200,
        truncated: false, matches: [{
          ...prices, name: "Example item", buy_price: 120, profit_per_cast: 200,
          roi_pct: 100, profit_per_limit: 20000, profit_per_hour: 240000, profitable: true,
        }],
      };
      return response as never;
    }
    if (path === "/api/status")
      return { ...status, window: nativeWindow } as never;
    if (path === "/api/window") {
      nativeWindow = { ...nativeWindow, ...(body as Partial<WindowState>) };
      return { ok: true, window: nativeWindow } as never;
    }
    if (path === "/api/models")
      return { models: [{ slug: "demo", display_name: "Demo" }] } as never;
    if (path === "/api/state-files")
      return { active: status.state_file, candidates: [] } as never;
    if (path === "/api/conversations") return {} as never;
    if (path === "/api/goals") {
      if (!body) return goals as never;
      const goal = (body as { kind: string }).kind === "preset" ? presetGoal : skillGoal;
      const duplicate = goals.goals.some(({ id }) => id === goal.id);
      if (!duplicate) goals = { ...goals, goals: [...goals.goals, goal] };
      return { ...goals, saved: !duplicate, duplicate } as never;
    }
    if (path === "/api/goals/delete") {
      goals = { ...goals, goals: goals.goals.filter(({ id }) => id !== (body as { id: number }).id) };
      return { ...goals, deleted: true } as never;
    }
    if (path.startsWith("/api/memories"))
      return (body ? { saved: true, id: 1 } : { memories: [] }) as never;
    if (path.startsWith("/api/bank"))
      return {
        ok: true,
        bank: {
          items: [{ name: "Example rune", quantity: 200 }],
          total_matches: 1,
          bank_total_items: 800,
        },
        inventory: [],
      } as never;
    if (path.startsWith("/api/progress"))
      return {
        ok: true,
        quests: [{ name: "Example quest", state: "IN_PROGRESS" }],
        total_matches: 1,
      } as never;
    if (path.startsWith("/api/wiki"))
      return {
        ok: true,
        extract: "Example extract",
        results: [
          {
            title: "Example",
            url: "https://oldschool.runescape.wiki/w/Example",
          },
        ],
      } as never;
    if (path.startsWith("/api/ge")) return { ok: true, matches: [] } as never;
    if (path === "/api/chat")
      return { reply: "Example answer", tools_used: [] } as never;
    return {} as never;
  });
});

describe("Goal planner", () => {
  async function openPlanner() {
    const { container } = render(<App />);
    await screen.findByText("Example Player");
    fireEvent.click(screen.getByRole("button", { name: "Progreso" }));
    const planner = container.querySelector<HTMLElement>(".goals-feature")!;
    await within(planner).findByRole("option", { name: "Dragon Slayer II" });
    return planner;
  }

  it("pins a preset and renders live requirements without asking the model or adding inline styles", async () => {
    const planner = await openPlanner();
    const goals = within(planner);
    fireEvent.change(goals.getByLabelText("Meta predefinida"), { target: { value: "dragon_slayer_ii" } });
    fireEvent.click(goals.getByRole("button", { name: "Fijar meta" }));
    const progress = await goals.findByRole("progressbar");
    expect(progress).toHaveAttribute("value", "50");
    expect(progress).toHaveAttribute("max", "100");
    expect(planner.querySelector(".req-met")).toHaveTextContent("Magic 75");
    expect(planner.querySelector(".req-missing")).toHaveTextContent("Dream Mentor");
    expect(vi.mocked(api)).toHaveBeenCalledWith("/api/goals", { kind: "preset", preset_key: "dragon_slayer_ii" });
    expect(vi.mocked(api).mock.calls.some(([path]) => path.startsWith("/api/chat"))).toBe(false);
    expect(planner.querySelector("img, [style]")).toBeNull();
  });

  it("adds a skill goal, sends its route prompt to chat, then removes the goal", async () => {
    const planner = await openPlanner();
    const goals = within(planner);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 404 })));
    try {
      fireEvent.change(goals.getByLabelText("Habilidad"), { target: { value: "Slayer" } });
      fireEvent.change(goals.getByLabelText("Nivel objetivo"), { target: { value: "83" } });
      fireEvent.submit(planner.querySelector("#goal-skill-form")!);
      expect(await goals.findByRole("heading", { name: "Slayer 83" })).toBeInTheDocument();
      expect(vi.mocked(api)).toHaveBeenCalledWith("/api/goals", { kind: "skill", skill_name: "Slayer", target_level: 83 });
      fireEvent.click(goals.getByRole("button", { name: "Pedir ruta" }));
      await waitFor(() => expect(vi.mocked(api)).toHaveBeenCalledWith("/api/chat", {
        message: "¿Qué ruta me recomiendas para Slayer 83? Requisitos pendientes: Slayer 83.",
      }));
      expect(await screen.findByText("Example answer")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Progreso" }));
      const remove = goals.getByRole("button", { name: "Eliminar" });
      await waitFor(() => expect(remove).toBeEnabled());
      fireEvent.click(remove);
      expect(await goals.findByText("No hay metas guardadas.")).toBeInTheDocument();
      expect(vi.mocked(api)).toHaveBeenCalledWith("/api/goals/delete", { id: 2 });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("RuneScribe modular frontend", () => {
  it("hydrates the saved language and persists language changes", async () => {
    const fallback = vi.mocked(api).getMockImplementation()!;
    let language = "pt-BR";
    vi.mocked(api).mockImplementation(async (path, body, signal) => {
      if (path === "/api/status") return { ...status, language } as never;
      if (path === "/api/language") {
        language = (body as { language: string }).language;
        return { ok: true, language } as never;
      }
      return fallback(path, body, signal);
    });
    render(<App />);
    const select = await screen.findByRole("combobox", { name: "Selecionar idioma" });
    await waitFor(() => expect(select).toBeEnabled());
    expect(select).toHaveValue("pt-BR");
    fireEvent.change(select, { target: { value: "en" } });
    expect(await screen.findByRole("button", { name: "Send message" })).toBeInTheDocument();
    expect(vi.mocked(api)).toHaveBeenCalledWith("/api/language", { language: "en" });
    expect(screen.getByRole("combobox", { name: "Select language" })).toHaveValue("en");
  });

  it("displays streamed text before the terminal reply and replaces it with the final message", async () => {
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    const encoder = new TextEncoder();
    const fetchStream = vi.fn().mockResolvedValue(new Response(new ReadableStream({
      start(controller) { stream = controller; },
    }), { headers: { "Content-Type": "text/event-stream; charset=utf-8" } }));
    vi.stubGlobal("fetch", fetchStream);
    try {
      render(<App />);
      const input = screen.getByRole("textbox", { name: "Consulta para RuneScribe" });
      const send = screen.getByRole("button", { name: "Enviar mensaje" });
      fireEvent.change(input, { target: { value: "Consulta ficticia" } });
      await waitFor(() => expect(send).toBeEnabled());
      fireEvent.click(send);
      expect(fetchStream).toHaveBeenCalledWith("/api/chat/stream", expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Accept: "text/event-stream", "X-CSRF-Token": expect.any(String) }),
      }));
      const first = encoder.encode('data: {"type":"delta","text":"Guía"}\n\n');
      const split = first.indexOf(0xc3) + 1;
      stream.enqueue(first.slice(0, split));
      stream.enqueue(first.slice(split));
      expect(await screen.findByText("Guía", { exact: true })).toBeInTheDocument();
      expect(send).toBeDisabled();
      stream.enqueue(encoder.encode('data: {"type":"tool","name":"search_osrs_wiki","ok":true}\n\n'));
      expect(await screen.findByText("Consultando tu personaje y la Wiki…")).toBeInTheDocument();
      stream.enqueue(encoder.encode('data: {"type":"done","reply":"Guía final","tools_used":[{"name":"search_osrs_wiki","ok":true}]}\n\n'));
      stream.close();
      expect(await screen.findByText("Guía final")).toBeInTheDocument();
      expect(screen.queryByText("Guía", { exact: true })).toBeNull();
      expect(vi.mocked(api).mock.calls.some(([path]) => path === "/api/chat")).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("ships 39 distinct 24×24 SVG sprites and renders decorative spans", () => {
    const css = readFileSync(resolve("src/styles/sprites.css"), "utf8");
    const images = [...css.matchAll(/data:image\/svg\+xml,([^"]+)/g)]
      .map(([, data]) => decodeURIComponent(data));
    expect(images).toHaveLength(39);
    expect(new Set(images).size).toBe(39);
    for (const image of images) {
      expect(image).toContain('viewBox="0 0 24 24"');
      expect(image).toContain('stroke="#090d16"');
    }
    const { container } = render(<App />);
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(container.querySelector('span.game-icon[aria-hidden="true"]')).toBeInTheDocument();
  });

  it("uses the legacy chat endpoint when the server returns 404 for streaming", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ error: "Ruta no disponible." }),
      { status: 404, headers: { "Content-Type": "application/json" } },
    )));
    try {
      render(<App />);
      fireEvent.change(screen.getByRole("textbox", { name: "Consulta para RuneScribe" }), {
        target: { value: "Consulta ficticia" },
      });
      const send = screen.getByRole("button", { name: "Enviar mensaje" });
      await waitFor(() => expect(send).toBeEnabled());
      fireEvent.click(send);
      expect(await screen.findByText("Example answer")).toBeInTheDocument();
      expect(vi.mocked(api)).toHaveBeenCalledWith("/api/chat", { message: "Consulta ficticia" });
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("hydrates and manages conversations without asking the model", async () => {
    const fallback = vi.mocked(api).getMockImplementation()!;
    let first = { id: 1, title: "Quest Cape", pinned: false, last_message: "Dragon Slayer II", message_count: 2, updated_at: new Date().toISOString() };
    const second = { id: 2, title: "Farming", pinned: false, last_message: "Herbs", message_count: 2, updated_at: new Date().toISOString() };
    let threads = [first, second];
    let active: number | null = 1;
    const messages = [{ id: 1, role: "user", content: "Historial de Quest Cape" }];
    vi.mocked(api).mockImplementation(async (path, body, signal) => {
      if (path.startsWith("/api/conversations")) {
        const data = body as { pinned?: boolean; title?: string } | undefined;
        if (path.endsWith("/pin")) first = { ...first, pinned: data!.pinned! };
        if (path.endsWith("/rename")) first = { ...first, title: data!.title! };
        threads = threads.map((thread) => thread.id === 1 ? first : thread);
        if (path.endsWith("/draft")) active = null;
        if (path.endsWith("/select")) active = 1;
        if (path.endsWith("/delete")) { threads = [second]; active = null; }
        return { active_id: active, threads, messages: active === 1 ? messages : [] } as never;
      }
      return fallback(path, body, signal);
    });
    const { container } = render(<App />);
    await screen.findByText("Historial de Quest Cape");
    const toggle = container.querySelector("#threads-toggle-btn")!;
    fireEvent.click(toggle);
    const panel = container.querySelector(".thread-panel")! as HTMLElement;
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const search = within(panel).getByRole("searchbox");
    fireEvent.change(search, { target: { value: "dragon" } });
    expect(within(panel).queryByText("Farming")).not.toBeInTheDocument();
    expect(within(panel).getByText("Quest Cape")).toBeInTheDocument();
    fireEvent.change(search, { target: { value: "missing" } });
    expect(within(panel).getByText("No hay conversaciones que coincidan.")).toBeInTheDocument();
    fireEvent.change(search, { target: { value: "quest" } });
    fireEvent.click(within(panel).getByRole("button", { name: "Fijar conversación" }));
    await within(panel).findByText("Fijadas");
    expect(api).toHaveBeenCalledWith("/api/conversations/pin", { id: 1, pinned: true });
    fireEvent.click(within(panel).getByRole("button", { name: "Desfijar conversación" }));
    await within(panel).findByRole("button", { name: "Fijar conversación" });
    expect(api).toHaveBeenCalledWith("/api/conversations/pin", { id: 1, pinned: false });
    fireEvent.click(within(panel).getByRole("button", { name: "Renombrar conversación" }));
    fireEvent.change(within(panel).getByLabelText("Título de la conversación"), { target: { value: "Quest route" } });
    fireEvent.click(within(panel).getByRole("button", { name: "Guardar cambios" }));
    await within(panel).findByText("Quest route");
    expect(api).toHaveBeenCalledWith("/api/conversations/rename", { id: 1, title: "Quest route" });
    expect(panel.querySelector("img, [style]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Nueva conversación" }));
    await waitFor(() => expect(toggle).toHaveTextContent("Borrador"));
    expect(api).toHaveBeenCalledWith("/api/conversations/draft", {});
    expect(screen.queryByText("Historial de Quest Cape")).not.toBeInTheDocument();
    fireEvent.click(toggle);
    fireEvent.click(within(panel).getByRole("button", { name: /Quest route.*mensajes/ }));
    await screen.findByText("Historial de Quest Cape");
    await waitFor(() => expect(toggle).toHaveAttribute("aria-expanded", "false"));
    expect(api).toHaveBeenCalledWith("/api/conversations/select", { id: 1 });
    fireEvent.click(toggle);
    fireEvent.click(within(panel).getByRole("button", { name: /^Eliminar$/ }));
    expect(api).not.toHaveBeenCalledWith("/api/conversations/delete", { id: 1 });
    fireEvent.click(within(panel).getByRole("button", { name: "Cancelar" }));
    expect(within(panel).queryByText("¿Eliminar esta conversación?")).not.toBeInTheDocument();
    fireEvent.click(within(panel).getByRole("button", { name: /^Eliminar$/ }));
    fireEvent.click(within(panel).getByRole("button", { name: "Confirmar eliminación" }));
    await waitFor(() => expect(within(panel).queryByText("Quest route")).not.toBeInTheDocument());
    expect(api).toHaveBeenCalledWith("/api/conversations/delete", { id: 1 });
    expect(vi.mocked(api).mock.calls.some(([path, body]) => path === "/api/conversations" && body)).toBe(false);
    expect(vi.mocked(api).mock.calls.some(([path]) => path.startsWith("/api/chat"))).toBe(false);
  });

  it("exports a local JSON backup without calling chat", async () => {
    const fallback = vi.mocked(api).getMockImplementation()!;
    vi.mocked(api).mockImplementation(async (path, body, signal) => {
      if (path === "/api/backup/export") return { schema_version: 1, memories: [] } as never;
      return fallback(path, body, signal);
    });
    const createObjectURL = vi.fn(() => "blob:backup");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL }));
    const download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    try {
      render(<App />);
      fireEvent.click(screen.getByRole("button", { name: "Notas" }));
      fireEvent.click(screen.getByText("Copia de seguridad"));
      fireEvent.click(await screen.findByRole("button", { name: "Exportar JSON" }));

      await screen.findByText("Se inició la descarga de la copia de seguridad.");
      expect(api).toHaveBeenCalledWith("/api/backup/export");
      expect(createObjectURL).toHaveBeenCalledWith(expect.objectContaining({ type: "application/json" }));
      expect((download.mock.instances[0] as HTMLAnchorElement).download).toMatch(/^runescribe-backup-\d{4}-\d{2}-\d{2}\.json$/);
      await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith("blob:backup"));
      expect(vi.mocked(api).mock.calls.some(([path]) => path === "/api/chat")).toBe(false);
    } finally {
      download.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("validates backup files locally and refreshes notes and conversations after import", async () => {
    const fallback = vi.mocked(api).getMockImplementation()!;
    const note = { tema: "Ruta de prueba", contenido: "Nota recuperada" };
    const payload = { schema_version: 1, memories: [note] };
    let imported = false;
    vi.mocked(api).mockImplementation(async (path, body, signal) => {
      if (path === "/api/backup/import") {
        imported = true;
        return {
          ok: true,
          imported: { memories: 1, conversations: 0, goals: 0, watchlist: 0 },
          skipped: { memories: 1, conversations: 0, goals: 2, watchlist: 0 },
        } as never;
      }
      if (path === "/api/memories" && imported) return { memories: [{ id: 1, ...note }] } as never;
      return fallback(path, body, signal);
    });
    const { container } = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Notas" }));
    fireEvent.click(screen.getByText("Copia de seguridad"));
    const input = screen.getByLabelText("Archivo JSON de copia de seguridad");
    await waitFor(() => {
      expect(screen.getByRole<HTMLButtonElement>("button", { name: "Importar JSON" }).disabled).toBe(false);
    });
    const selectFile = (content: string) => {
      const file = Object.assign(new File([content], "backup.json"), {
        text: async () => content,
      });
      fireEvent.change(input, { target: { files: [file] } });
    };
    selectFile("{".repeat(524289));
    await screen.findByText("El archivo supera el límite de 512 KiB.");
    selectFile("{");
    await screen.findByText("El archivo no contiene JSON válido.");
    expect(vi.mocked(api).mock.calls.some(([path]) => path === "/api/backup/import")).toBe(false);

    selectFile(JSON.stringify(payload));
    await screen.findByText("Importados: 1 notas, 0 hilos, 0 metas, 0 GE (omitidos: 3).");
    expect(api).toHaveBeenCalledWith("/api/backup/import", payload);
    expect(api).toHaveBeenCalledWith("/api/conversations");
    await screen.findByText(note.contenido);
    expect(container.querySelector(".backup-panel")?.querySelector("img, [style]")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
  });

  it("edits a saved note inline and displays its content as text", async () => {
    const fallback = vi.mocked(api).getMockImplementation()!;
    let note = { id: 1, tema: "Meta", contenido: "Quest Cape" };
    vi.mocked(api).mockImplementation(async (path, body, signal) => {
      if (path === "/api/memories/update") {
        note = body as typeof note;
        return { updated: true, ...note } as never;
      }
      if (path === "/api/memories") return { memories: [note] } as never;
      return fallback(path, body, signal);
    });
    const { container } = render(<App />);
    fireEvent.click(within(screen.getByRole("navigation", {
      name: "Navegación principal",
    })).getByRole("button", { name: "Notas" }));
    fireEvent.click(await screen.findByRole("button", { name: "Editar memoria 1: Meta" }));
    const contenido = "<img src=x>Quest Cape";
    fireEvent.change(screen.getByLabelText("Editar tema de la nota"), {
      target: { value: "Misiones" },
    });
    fireEvent.change(screen.getByLabelText("Editar contenido de la nota"), {
      target: { value: contenido },
    });
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await screen.findByText("Cambios guardados.");
    await screen.findByText(contenido);
    expect(api).toHaveBeenCalledWith("/api/memories/update", {
      id: 1, tema: "Misiones", contenido,
    });
    expect(container.querySelectorAll("img")).toHaveLength(0);
  });

  it("keeps metrics inside a closed disclosure even without tools", () => {
    render(<MessageBubble message={{
      id: 1, role: "assistant", content: "Example answer",
      metrics: {
        duration_ms: 1500, rounds: 1, tools_count: 0,
        input_tokens: 320, output_tokens: 140, total_tokens: 460,
      },
    }} />);
    const details = screen.getByText("Detalles de la respuesta")
      .closest("details.tool-details") as HTMLElement;
    expect(details).not.toHaveAttribute("open");
    expect(within(details).getByText("1.5 s")).toBeInTheDocument();
    expect(within(details).getByText("1 ronda")).toBeInTheDocument();
    const tokens = within(details).getByText("Entrada: 320 · Salida: 140 · Total: 460 tokens");
    expect(tokens.closest(".metrics-row")).toBeInTheDocument();
  });

  it("renders tool labels inside a closed disclosure", () => {
    const { container } = render(
      <MessageBubble message={{
        id: 1,
        role: "assistant",
        content: "Example answer",
        tools_used: [
          { name: "query_player_bank", ok: true },
          { name: "search_osrs_wiki", ok: false },
        ],
      }} />,
    );
    const summary = screen.getByText("Consultas realizadas (2)");
    const details = summary.closest("details");
    expect(details).not.toHaveAttribute("open");
    expect(screen.getByText("Banco y equipo")).toBeInTheDocument();
    expect(screen.getByText("OSRS Wiki · sin datos")).toBeInTheDocument();
    expect(container).not.toHaveTextContent("query_player_bank");
    expect(container.querySelectorAll("img")).toHaveLength(0);
  });

  it("opens all five main sections by default and keeps their panels mounted when collapsed", async () => {
    render(<App />);
    await screen.findByText("Example Player");
    for (const title of [
      "Habilidades", "Farming & Birdhouses", "Misiones & Logros",
      "Oráculo GE & Wiki", "Notas y objetivos (0)",
    ]) {
      const trigger = screen.getByText(title, {
        selector: ".section-title > span",
      }).closest("button")!;
      expect(trigger).toHaveAttribute("aria-expanded", "true");
      const panelId = trigger.getAttribute("aria-controls")!;
      fireEvent.click(trigger);
      expect(trigger).toHaveAttribute("aria-expanded", "false");
      expect(document.getElementById(panelId))
        .toHaveAttribute("data-state", "closed");
    }
  });

  it("groups herbs, trees, other crops and birdhouses under separate headings", async () => {
    render(<App />);
    await screen.findByText("Example herb");
    for (const [title, entry] of [
      ["Herb patches", "Example herb"],
      ["Tree patches", "Magic tree"],
      ["Otros cultivos", "Example allotment"],
      ["Birdhouses", "Birdhouse · Example birdhouse"],
    ]) {
      const heading = screen.getByText(title, { selector: ".run-group h3" });
      const group = within(heading.closest("section")!);
      expect(group.getByText("(1)")).toBeInTheDocument();
      expect(group.getByText(entry)).toBeInTheDocument();
    }
    for (const id of ["patch-count", "farming", "birdhouses"])
      expect(document.querySelectorAll(`#${id}`)).toHaveLength(1);
  });

  it("switches discovered characters and refreshes the HUD without calling chat", async () => {
    const fallback = vi.mocked(api).getMockImplementation()!;
    const first = { path: status.state_file, name: "Example Player", filename: status.state_file, active: true };
    const second = { path: "SecondPlayer.json", name: "Second Player", filename: "SecondPlayer.json", active: false };
    let active = first.path;
    vi.mocked(api).mockImplementation(async (path, body, signal) => {
      const files = () => ({
        active,
        candidates: [first, second].map((item) => ({ ...item, active: item.path === active })),
      });
      if (path === "/api/state-files") return files() as never;
      if (path === "/api/state-files/select") {
        active = (body as { path: string }).path;
        return { ok: true, state_file: active, ...files() } as never;
      }
      if (path === "/api/status" && active === second.path)
        return { ...status, state_file: active, stats: { ...status.stats, player: { username: second.name } } } as never;
      return fallback(path, body, signal);
    });
    render(<App />);
    await screen.findByText(first.name);
    const openMenu = () => fireEvent.pointerDown(screen.getByRole("button", { name: "Abrir menú" }), {
      button: 0,
      ctrlKey: false,
    });
    openMenu();
    expect(await screen.findByRole("menuitem", { name: "Example Player (ExamplePlayer.json)" }))
      .toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getByRole("menuitem", { name: "Second Player (SecondPlayer.json)" }));
    await screen.findByText(second.name);
    expect(document.getElementById("state-path")).toHaveTextContent(second.path);
    const calls = vi.mocked(api).mock.calls;
    expect(calls.some(([path]) => path === "/api/state-files")).toBe(true);
    const selection = calls.findIndex(([path]) => path === "/api/state-files/select");
    expect(selection).toBeGreaterThan(-1);
    expect(calls[selection][1]).toEqual({ path: second.path });
    expect(calls.slice(selection + 1).some(([path]) => path === "/api/status")).toBe(true);
    expect(calls.some(([path]) => path.startsWith("/api/chat"))).toBe(false);

    openMenu();
    fireEvent.click(await screen.findByRole("menuitem", { name: "Cambiar archivo JSON…" }));
    const input = screen.getByRole("textbox", { name: "Ruta del archivo JSON del personaje" });
    fireEvent.change(input, { target: { value: first.path } });
    fireEvent.click(screen.getByRole("button", { name: "Conectar" }));
    await screen.findByText(first.name);
    expect(vi.mocked(api)).toHaveBeenCalledWith("/api/state-files/select", { path: first.path });
    expect(input).not.toBeInTheDocument();
  });

  it("counts ready runs and dismisses their alert without notifying twice", async () => {
    const fallback = vi.mocked(api).getMockImplementation()!;
    vi.mocked(api).mockImplementation(async (path, body, signal) => {
      if (path === "/api/status") return {
        ...status,
        stats: {
          ...status.stats,
          timers: {
            farming: [{ crop: "Example herb", patch: "Example patch", state: "HARVESTABLE" }],
            birdhouses: [{ house: "Example trap", state: "GROWING", readyAt: "2000-01-01T00:00:00Z" }],
          },
        },
      } as never;
      return fallback(path, body, signal);
    });
    const { container } = render(<App />);
    expect(await screen.findByText("Listos: 2")).toHaveClass("ready-pill");
    const toggle = screen.getByRole("button", { name: "Alertas" });
    expect(toggle).toHaveAttribute("id", "run-alerts-toggle");
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelector(".run-alert-banner")).toBeNull();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(localStorage.getItem("runescribe.run_alerts")).toBe("true");
    const banner = container.querySelector<HTMLElement>(".run-alert-banner")!;
    expect(banner).toHaveAttribute("role", "status");
    expect(within(banner).getByText("Example herb (Example patch)")).toBeInTheDocument();
    expect(within(banner).getByText("Birdhouse · Example trap")).toBeInTheDocument();
    fireEvent.click(within(banner).getByRole("button", { name: "Cerrar alerta" }));
    expect(banner).not.toBeInTheDocument();
    fireEvent.click(toggle);
    fireEvent.click(toggle);
    expect(container.querySelector(".run-alert-banner")).toBeNull();
    expect(container.querySelectorAll("img")).toHaveLength(0);
  });

  it("pins and expands the native window using the local window endpoint without model calls", async () => {
    render(<App />);
    await screen.findByText("Example Player");
    const pin = screen.getByRole("button", {
      name: "Fijar ventana siempre visible",
    });
    expect(pin).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(pin);
    await waitFor(() => expect(pin).toHaveAttribute("aria-pressed", "true"));
    expect(vi.mocked(api)).toHaveBeenCalledWith("/api/window", {
      always_on_top: true,
    });
    fireEvent.pointerDown(screen.getByRole("button", { name: "Abrir menú" }), {
      button: 0,
      ctrlKey: false,
    });
    const expand = await screen.findByRole("menuitem", {
      name: "Vista Escritorio (1180px)",
    });
    fireEvent.click(expand);
    await waitFor(() =>
      expect(vi.mocked(api)).toHaveBeenCalledWith("/api/window", {
        mode: "wide",
      }),
    );
    expect(
      vi.mocked(api).mock.calls.some(([path]) => path === "/api/chat"),
    ).toBe(false);
  });
  it("prerenders semantic IDs exactly once without client credentials", () => {
    const html = renderToString(<App />);
    for (const id of [
      "connection",
      "player-name",
      "tab-state",
      "tab-gear",
      "tab-memory",
      "memory-count",
      "bank-search",
      "bank-results",
      "progress-search",
      "diary-progress",
      "combat-progress",
      "equipment",
      "memory-form",
      "oracle-form",
      "chat-form",
      "welcome",
    ])
      expect(html.match(new RegExp(`id="${id}"`, "g"))).toHaveLength(1);
    expect(html.indexOf('id="progress-search"')).toBeLessThan(
      html.indexOf('id="equipment"'),
    );
  });
  it("renders skills and supports mobile section navigation and immediate quest filters", async () => {
    render(<App />);
    await screen.findByText("Example Player");
    const skill = document.querySelector('[data-skill="attack"]');
    expect(skill).toHaveClass("skill-max");
    const nav = within(
      screen.getByRole("navigation", { name: "Navegación principal" }),
    );
    fireEvent.click(nav.getByRole("button", { name: "Progreso" }));
    fireEvent.click(screen.getByRole("button", { name: "En curso" }));
    await waitFor(() =>
      expect(
        vi
          .mocked(api)
          .mock.calls.some(
            ([path]) =>
              path.includes("/api/progress?") &&
              path.includes("status=in_progress"),
          ),
      ).toBe(true),
    );
  });
  it("opens the accessible bank drawer and searches RAM without asking the model", async () => {
    render(<App />);
    await screen.findByText("Example Player");
    fireEvent.click(screen.getByRole("button", { name: "Abrir banco" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByRole("searchbox"), {
      target: { value: "rune" },
    });
    await within(dialog).findByText("Example rune");
    expect(
      vi.mocked(api).mock.calls.some(([path]) => path === "/api/chat"),
    ).toBe(false);
  });
  it("saves a manual note with the existing POST contract and preserves safety", async () => {
    render(<App />);
    await screen.findByText("Example Player");
    fireEvent.click(
      within(
        screen.getByRole("navigation", { name: "Navegación principal" }),
      ).getByRole("button", { name: "Notas" }),
    );
    fireEvent.change(screen.getByLabelText("Tema de la nota"), {
      target: { value: "Meta" },
    });
    fireEvent.change(screen.getByLabelText("Contenido de la nota"), {
      target: { value: "<img src=x>Quest Cape" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Guardar nota" }));
    await screen.findByText("Nota guardada.");
    expect(vi.mocked(api)).toHaveBeenCalledWith("/api/memories", {
      tema: "Meta",
      contenido: "<img src=x>Quest Cape",
    });
    expect(screen.getByLabelText("Contenido de la nota")).toHaveValue("");
    expect(document.querySelectorAll("img")).toHaveLength(0);
  });
  it("renders Markdown as safe React nodes with no images or executable links", () => {
    const { container } = render(
      <MessageBubble
        message={{
          id: 1,
          role: "assistant",
          content:
            "# Heading\n- **Example**\n<img src=x onerror=fake()>\n[bad](javascript:fake())\n![image](https://example.com/x.png)",
        }}
      />,
    );
    expect(container.querySelectorAll("img,script")).toHaveLength(0);
    expect(container.querySelector('a[href^="javascript:"]')).toBeNull();
    expect(screen.getByText("Example")).toBeInTheDocument();
  });
  it("shows session XP/h, GP and activity deltas and resets without chat", async () => {
    render(<AppProvider><SessionProgressCard /></AppProvider>);
    const card = within(document.querySelector<HTMLElement>("#session-progress")!);
    expect(await card.findByText("300")).toBeVisible();
    expect(card.getByText("-250")).toBeVisible();
    expect(card.getByText("Magic")).toBeVisible();
    expect(card.getByText("Example boss")).toBeVisible();
    fireEvent.click(card.getByRole("button", { name: "Reiniciar sesión" }));
    expect(await card.findByText("Sin cambios en la sesión.")).toBeVisible();
    expect(card.queryByText("Magic")).toBeNull();
    expect(card.queryByText("Example boss")).toBeNull();
    expect(api).toHaveBeenCalledWith("/api/session/reset", {});
    expect(vi.mocked(api).mock.calls.some(([path]) => path.startsWith("/api/chat"))).toBe(false);
  });

  it("adds targets, refreshes watchlist alerts and removes the item without chat", async () => {
    render(<MarketPanel />);
    const panel = within(document.querySelector<HTMLElement>("#watchlist-panel")!);
    await panel.findByText("No hay objetos en seguimiento.");
    fireEvent.change(panel.getByLabelText("Objeto a seguir"), { target: { value: "Example item" } });
    fireEvent.change(panel.getByLabelText("Objetivo de compra (GP)"), { target: { value: "110" } });
    fireEvent.change(panel.getByLabelText("Objetivo de venta (GP)"), { target: { value: "115" } });
    fireEvent.click(panel.getByRole("button", { name: "Añadir" }));
    expect(await panel.findByText("Example item")).toBeVisible();
    expect(api).toHaveBeenCalledWith("/api/watchlist", {
      item_name: "Example item", target_buy: 110, target_sell: 115,
    });
    fireEvent.click(panel.getByRole("button", { name: "Actualizar precios" }));
    expect(await panel.findByText("Objetivo de compra alcanzado")).toHaveClass("watchlist-alert");
    expect(panel.getByText("Objetivo de venta alcanzado")).toHaveClass("watchlist-alert");
    expect(panel.getByText("18 GP")).toBeVisible();
    expect(api).toHaveBeenCalledWith("/api/watchlist?refresh=1", undefined);
    fireEvent.click(panel.getByRole("button", { name: "Quitar Example item" }));
    expect(await panel.findByText("No hay objetos en seguimiento.")).toBeVisible();
    expect(api).toHaveBeenCalledWith("/api/watchlist/delete", { id: 1 });
    expect(vi.mocked(api).mock.calls.some(([path]) => path.startsWith("/api/chat"))).toBe(false);
  });

  it("calculates High Alch profit, ROI, limit profit and hourly GP with CSP-safe markup", async () => {
    const { container } = render(<MarketPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Calculadora de High Alch" }));
    const panel = within(container.querySelector<HTMLElement>("#alch-panel")!);
    fireEvent.change(panel.getByLabelText("Objeto para High Alch"), { target: { value: "Example item" } });
    fireEvent.change(panel.getByLabelText("Coste de Nature rune (opcional)"), { target: { value: "80" } });
    fireEvent.click(panel.getByRole("button", { name: "Calcular" }));
    const results = within(panel.getByRole("status"));
    expect(await results.findByText("200 GP")).toHaveClass("alch-positive");
    expect(results.getByText("100%")).toBeVisible();
    expect(results.getByText("20.000 GP")).toBeVisible();
    expect(results.getByText("240.000 GP")).toBeVisible();
    expect(results.getByText("Coste de Nature rune · 80 GP")).toBeVisible();
    expect(api).toHaveBeenCalledWith("/api/alch?q=Example+item&nature=80");
    expect(container.querySelector("img, [style]")).toBeNull();
  });

  it("queries the direct oracle and only exposes Wiki HTTPS links", async () => {
    render(<DirectOracle />);
    fireEvent.change(screen.getByLabelText("Modo de consulta"), {
      target: { value: "wiki" },
    });
    fireEvent.change(
      screen.getByLabelText("Consultar Grand Exchange u OSRS Wiki"),
      { target: { value: "Example & boss" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Consultar" }));
    await screen.findByText("Example extract");
    expect(screen.getByRole("link", { name: "Example" })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
    expect(
      vi
        .mocked(api)
        .mock.calls.some(
          ([path]) => path === "/api/wiki?q=Example%20%26%20boss",
        ),
    ).toBe(true);
  });
  it("keeps countdowns and partial cached progress semantics", () => {
    const now = Date.parse("2030-01-01T00:00:00Z");
    expect(countdown("2030-01-01T00:01:01Z", "GROWING", now)).toBe(
      "Listo en 1 min 1 s",
    );
    expect(countdown("2029-01-01T00:00:00Z", "DEAD", now)).toBe("");
    const result = cachedProgress(
      status.quests,
      "example",
      "quests",
      "in_progress",
    );
    expect(result?.cached).toBe(true);
    expect(result?.quests).toHaveLength(1);
    expect(cachedProgress({ ok: false }, "", "all", "all")).toBeNull();
  });
});
it("submits and clears chat even when scrolling returns a non-cleanup value", async () => {
  const scroll = vi
    .spyOn(Element.prototype, "scrollIntoView")
    .mockImplementation(() => Promise.resolve() as unknown as void);
  try {
    render(<App />);
    await screen.findByText("Example Player");
    fireEvent.change(screen.getByLabelText("Consulta para RuneScribe"), {
      target: { value: "Example question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar mensaje" }));
    await screen.findByText("Example answer");
    expect(screen.getByLabelText("Consulta para RuneScribe")).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Limpiar chat" }));
    await waitFor(() =>
      expect(screen.queryByText("Example answer")).not.toBeInTheDocument(),
    );
  } finally {
    scroll.mockRestore();
  }
});


it("orders scrambled skills in the exact OSRS 3 by 8 order with stable unknowns", async () => {
  const ordered = [
    "Attack", "Hitpoint", "Mining", "Strength", "Agility", "Smithing",
    "Defense", "Herblore", "Fishing", "Ranged", "Thieving", "Cooking",
    "Prayer", "Crafting", "Firemaking", "Magic", "Fletching", "Woodcutting",
    "Runecrafting", "Slayer", "Farming", "Construction", "Hunter", "Sailing",
  ];
  const fallback = vi.mocked(api).getMockImplementation()!;
  vi.mocked(api).mockImplementation(async (path, body, signal) => {
    if (path === "/api/status") return {
      ...status, stats: { ...status.stats, skills: Object.fromEntries(
        ["Example Z", ...[...ordered].reverse(), "Example A"].map((name) => [name, 50]),
      ) },
    } as never;
    return fallback(path, body, signal);
  });
  render(<App />);
  await screen.findByText("Example Player");
  const skills = [...document.querySelectorAll("#skills .skill")];
  expect(skills.map((skill) => skill.querySelector("span")?.textContent))
    .toEqual([...ordered, "Example Z", "Example A"]);
  expect(skills[1]).toHaveAttribute("data-skill", "hitpoints");
  expect(skills[6]).toHaveAttribute("data-skill", "defence");
  expect(skills[18]).toHaveAttribute("data-skill", "runecraft");
});

it("separates fruit trees from regular tree patches and other crops", async () => {
  const fallback = vi.mocked(api).getMockImplementation()!;
  vi.mocked(api).mockImplementation(async (path, body, signal) => {
    if (path === "/api/status") return {
      ...status, stats: { ...status.stats, timers: { farming: [
        { crop: "Papaya tree", state: "GROWING" },
        { patch: "Fruit tree", crop: "Dragonfruit tree", state: "GROWING" },
        { crop: "Magic tree", state: "GROWING" },
        { patch: "Hardwood tree", crop: "Mahogany", state: "GROWING" },
        { patch: "Allotment", crop: "Example allotment", state: "GROWING" },
      ] } },
    } as never;
    return fallback(path, body, signal);
  });
  render(<App />);
  await screen.findByText("Papaya tree");
  for (const [title, crops] of [
    ["\u00c1rboles frutales", ["Papaya tree", "Dragonfruit tree"]],
    ["Tree patches", ["Magic tree"]],
    ["Otros cultivos", ["Mahogany", "Example allotment"]],
  ] as const) {
    const section = screen.getByText(title, { selector: ".run-group h3" }).closest("section")!;
    expect([...section.querySelectorAll(".activity strong")].map((node) => node.textContent))
      .toEqual(crops);
  }
});
