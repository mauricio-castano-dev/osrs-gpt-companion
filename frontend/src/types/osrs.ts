import type { Language } from "@/lib/i18n";

export type StateFileCandidate = {
  path: string;
  name: string;
  filename: string;
  active: boolean;
};

export type StateFilesResponse = {
  active: string;
  candidates: StateFileCandidate[];
};

export interface Item {
  name?: string;
  itemId?: number;
  quantity?: number;
  slot?: number;
}
export interface Offer extends Item {
  state?: string;
  quantitySold?: number;
  totalQuantity?: number;
  price?: number;
}
export interface Activity {
  type?: string;
  patch?: string;
  region?: string;
  crop?: string;
  space?: string;
  house?: string;
  state?: string;
  readyAt?: string;
  stage?: number;
  stages?: number;
}
export interface Daily {
  unlocked?: boolean;
  claimed?: boolean;
  claimedCount?: number;
  max?: number;
}
export interface Stats {
  ok?: boolean;
  player?: { username?: string; combatLevel?: number; world?: number };
  questPoints?: number;
  skills?: Record<string, number | { level?: number }>;
  timers?: {
    farming?: Activity[] | { entries?: Activity[]; active_count?: number };
    birdhouses?: Activity[] | { entries?: Activity[] };
  };
  dailies?: Record<string, Daily | unknown>;
  slayer?: {
    masterName?: string;
    points?: number;
    streak?: number;
    amount?: number;
    creatureName?: string;
    taskName?: string;
    creatureId?: number;
  };
  killCounts?: Record<string, number>;
}
export interface Items {
  ok?: boolean;
  bank?: {
    items?: Item[];
    total_matches?: number;
    bank_total_items?: number;
    truncated?: boolean;
  };
  inventory?: Item[];
  equipment?: Record<string, Item>;
  grandExchange?: Offer[];
  currency?: {
    bank?: { gp_equivalent: number } | null;
    inventory?: { gp_equivalent: number } | null;
  };
}
export interface Quest {
  name?: string;
  displayName?: string;
  state?: string;
}
export interface Task {
  name?: string;
  tier?: string;
  monster?: string;
  completed?: boolean;
  id?: number;
}
export interface Diary {
  tiers?: Record<string, boolean>;
  tasks?: Task[];
  total_matches?: number;
  truncated?: boolean;
}
export interface Progress {
  ok?: boolean;
  lastUpdated?: string;
  quests?: Quest[];
  total_matches?: number;
  truncated?: boolean;
  finished_count?: number;
  in_progress_count?: number;
  not_started_count?: number;
  achievementDiaries?: Record<string, Diary>;
  combatAchievements?: {
    available?: boolean;
    tiers?: Record<string, { completed?: number; total?: number }>;
    tasks?: Task[];
    total_matches?: number;
    truncated?: boolean;
  };
  cached?: boolean;
}
export interface WindowState {
  native?: boolean;
  always_on_top?: boolean;
  mode?: "compact" | "wide";
  width?: number;
  height?: number;
}
export interface Status {
  language?: Language;
  window?: WindowState;
  stats: Stats;
  items: Items;
  quests: Progress;
  model: string;
  state_file: string;
  lastUpdated?: string;
  freshness?: string;
  busy?: boolean;
  active_tools?: ToolUse[];
}
export interface ToolUse {
  name: string;
  ok: boolean;
}
export interface Metrics {
  duration_ms: number;
  rounds: number;
  tools_count: number;
  input_tokens?: number | null;
  output_tokens?: number | null;
  total_tokens?: number | null;
}
export interface Thread {
  pinned?: boolean;
  last_message?: string;
  id: number;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
}
export interface Message {
  id: number;
  role: "user" | "assistant";
  content: string;
  tools_used?: ToolUse[];
  lastUpdated?: string;
  freshness?: string;
  metrics?: Metrics | null;
  thread_id?: number | null;
  thread?: Thread;
}
export interface ChatReply {
  reply: string;
  tools_used: ToolUse[];
  lastUpdated?: string;
  freshness?: string;
  metrics?: Metrics;
  thread_id?: number | null;
  thread?: Thread;
}
export interface Memory {
  id: number;
  tema: string;
  contenido: string;
  created_at?: string;
}
export interface BackupPayload {
  schema_version: 1;
  exported_at?: string | null;
  memories?: Omit<Memory, "id">[];
  conversations?: {
    title: string;
    created_at?: string;
    updated_at?: string;
    messages: (Pick<Message, "role" | "content" | "tools_used" | "metrics"> & {
      lastUpdated?: string | null;
      created_at?: string;
    })[];
  }[];
  goals?: ({ created_at?: string } & ({
    kind: "preset";
    preset_key: string;
    skill_name?: null;
    target_level?: null;
  } | {
    kind: "skill";
    preset_key?: null;
    skill_name: string;
    target_level: number;
  }))[];
  watchlist?: (Pick<WatchlistItem, "item_name"> &
    Partial<Pick<WatchlistItem, "target_buy" | "target_sell" | "created_at">>)[];
}
export interface BackupCounts {
  memories: number;
  conversations: number;
  goals: number;
  watchlist: number;
}
export interface BackupImportSummary {
  ok: true;
  imported: BackupCounts;
  skipped: BackupCounts;
}
export interface GEItem {
  id?: number | null;
  name: string;
  high?: number | null;
  low?: number | null;
  highTime?: number | null;
  lowTime?: number | null;
  limit?: number | null;
  highalch?: number | null;
}
export interface GE {
  ok?: boolean;
  matches: GEItem[];
  truncated?: boolean;
}
type MarketPrices = Required<Omit<GEItem, "name" | "id">>;

export interface WatchlistItem extends MarketPrices {
  id: number;
  item_id?: number | null;
  item_name: string;
  target_buy: number | null;
  target_sell: number | null;
  created_at: string;
  ge_tax: number | null;
  net_margin: number | null;
  alch_profit: number | null;
  buy_alert: boolean;
  sell_alert: boolean;
}

export interface WatchlistResponse {
  refreshed: boolean;
  nature_rune_cost: number | null;
  items: WatchlistItem[];
  id?: number;
  saved?: boolean;
  duplicate?: boolean;
  deleted?: boolean;
}

export interface AlchMatch extends MarketPrices {
  id?: number | null;
  name: string;
  buy_price: number | null;
  profit_per_cast: number | null;
  roi_pct: number | null;
  profit_per_limit: number | null;
  profit_per_hour: number | null;
  profitable: boolean;
}

export interface AlchResponse {
  ok: true;
  nature_rune_cost: number | null;
  nature_rune_source: "observed" | "override" | "unavailable";
  casts_per_hour: number;
  matches: AlchMatch[];
  truncated: boolean;
}

export interface SessionSkillDelta {
  skill: string;
  xp_gained: number;
  level_delta: number;
  xp_per_hour: number;
}

export interface SessionKillDelta {
  boss: string;
  gained: number;
  current: number;
}

export interface SessionProgress {
  available: boolean;
  state_file: string;
  username: string | null;
  started_at: string | null;
  elapsed_seconds: number;
  total_xp_gained: number;
  xp_per_hour: number;
  levels_gained: number;
  gp_delta: number | null;
  quest_points_gained: number;
  skill_deltas: SessionSkillDelta[];
  kill_deltas: SessionKillDelta[];
}
export interface Wiki {
  ok?: boolean;
  extract?: string;
  results: { title: string; url: string }[];
  truncated?: boolean;
}
export interface Model {
  slug: string;
  display_name: string;
}
export type Section = "chat" | "state" | "gear" | "oracle" | "memory";

type GoalCategory = "quest" | "diary" | "combat";
type NumericGoalRequirement = { target: number; current: number | null; missing: number };

export type GoalRequirement = { met: boolean } & (
  | ({ type: "qp"; label: string } & NumericGoalRequirement)
  | ({ type: "skill"; skill: string } & NumericGoalRequirement)
  | { type: "quest"; quest: string; state: string }
  | { type: "diary"; region: string; tier: string }
);

export interface GoalPreset {
  key: string;
  title: string;
  category: GoalCategory;
  summary_counts: { skills: number; quests: number; qp: number | null; diary: boolean };
}

export interface EvaluatedGoal {
  id: number;
  kind: "preset" | "skill";
  preset_key: string | null;
  category: GoalCategory | "skill";
  title: string;
  skill_name: string | null;
  target_level: number | null;
  completed: boolean;
  progress_pct: number;
  met_count: number;
  total_count: number;
  requirements: GoalRequirement[];
}

export interface GoalsResponse {
  available: boolean;
  goals: EvaluatedGoal[];
  presets: GoalPreset[];
  skills: string[];
}
