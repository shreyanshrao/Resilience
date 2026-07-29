/**
 * Shared TypeScript types for Resilience Builder.
 * These are used by the client UI, the pure scoring engine and the server-side
 * API routes, so keep them free of any React / Node-only imports.
 */

/* ---------------------------------------------------------------- scenarios */

export const RISK_TIERS = ["Reduced", "Neutral", "Elevated", "Critical"] as const;
export type RiskTier = (typeof RISK_TIERS)[number];

/** The four 0-100 sub-scores every option carries. Higher is always better. */
export interface SubScores {
  cost: number;
  service: number;
  lead: number;
  risk: number;
}

export interface ScenarioOption {
  key: string;
  label: string;
  /** Display impact: % cost change, + = worse. Clamped to [-50, 60]. */
  cost: number;
  /** Display impact: lead-time days, - = faster. Clamped to [-60, 60]. */
  lead: number;
  /** Display impact: % service change, + = better. Clamped to [-40, 40]. */
  service: number;
  risk: RiskTier;
  note: string;
  outcome: string;
  insight?: string | null;
  scores: SubScores;
}

export interface ScenarioRound {
  id: string;
  prompt: string;
  options: ScenarioOption[];
}

export interface ScenarioMetrics {
  invDays: number;
  po: string;
  skus: number;
  window: number;
  /** [low, high] estimated financial impact. */
  fin: [string, string];
}

export interface Scenario {
  id: string;
  type: string;
  focus: string;
  /** 1 (easy) .. 3 (hard) — drives the escalation ordering. */
  difficulty: number;
  supplier: string;
  component: string;
  city: string;
  metrics: ScenarioMetrics;
  /** May contain {SUP} {COMP} {CITY} {GEO} {IND} {PO} {INV} {SKU} {WIN} {FINLO} {FINHI}. */
  narrative: string;
  rounds: ScenarioRound[];
  bestPractices: string[];
  /** "builtin" for the five shipped scenarios, "ai" for Claude-generated ones. */
  source?: "builtin" | "ai";
}

/* ------------------------------------------------------------------ session */

export interface Session {
  industry: string;
  geo: string;
  posture: string;
  startedAt: number;
}

/* --------------------------------------------------------------------- runs */

export interface Choice {
  round: number;
  key: string;
  label: string;
  cost: number;
  lead: number;
  service: number;
  risk: RiskTier;
  scores: SubScores;
  composite: number;
  outcome: string;
  insight: string | null;
}

export interface LiveMetrics {
  cost: number;
  service: number;
  lead: number;
  risk: RiskTier;
}

export interface Bench {
  optimal: number;
  industry: number;
  previous: number | null;
}

export interface Playbook {
  type: string;
  scenarioId: string;
  date: number;
  score: number;
  subs: SubScores;
  bench: Bench;
  decisions: string[];
  positives: string[];
  mistakes: string[];
  recommended: string[];
  bestPractices: string[];
  lessons: string[];
}

export interface CurrentRun {
  scenarioId: string;
  type: string;
  title: string;
  roundIdx: number;
  choices: Choice[];
  finished: boolean;
  live: LiveMetrics;
  startedAt: number;
  score?: number;
  subs?: SubScores;
  bench?: Bench;
  playbook?: Playbook;
}

export interface HistoryEntry {
  type: string;
  scenarioId: string;
  score: number;
  subs: SubScores;
  date: number;
}

/* ------------------------------------------------------- assessment modules */

export interface Tier {
  t: string;
  color: string;
  /** Maps onto the .pill CSS classes. Only present for supplier tiers. */
  cls?: RiskTier;
}

export interface SupplierProfile {
  name: string;
  vals: Record<string, number>;
  composite: number;
  tier: Tier;
  date: number;
  /** Optional AI narrative, filled in by /api/supplier-risk/analyze. */
  ai?: SupplierRiskAnalysis | null;
}

export interface MaturityRoadmapItem {
  dim: string;
  level: number;
  action: string;
}

export interface MaturityState {
  vals: Record<string, number>;
  score: number;
  avg: number;
  tier: Tier;
  roadmap: MaturityRoadmapItem[];
}

/* ------------------------------------------------------------------ wargame */

export interface PostureWeights {
  cost: number;
  service: number;
  lead: number;
  risk: number;
}

export interface WargamePosture {
  key: string;
  name: string;
  desc: string;
  w: PostureWeights;
  color: string;
}

export interface WargameResult {
  posture: WargamePosture;
  picks: ScenarioOption[];
  subs: SubScores;
  composite: number;
  agg: { cost: number; lead: number; service: number; risk: RiskTier };
}

export interface WargameRun {
  scn: Scenario;
  results: WargameResult[];
  winner: string;
}

/* --------------------------------------------------------- AI payload types */

export interface CoachingNote {
  title: string;
  body: string;
}

export interface Citation {
  title: string;
  url: string;
}

export interface SupplierRiskAnalysis {
  narrative: string;
  recommendations: string[];
  citations?: Citation[];
}

export interface MaturityRoadmapAnalysis {
  summary: string;
  priorities: { title: string; detail: string }[];
  citations?: Citation[];
}

export interface WargameInsight {
  verdict: string;
  citations?: Citation[];
}

/* ------------------------------------------------------- persisted app state */

export interface AppState {
  session: Session | null;
  current: CurrentRun | null;
  history: HistoryEntry[];
  playbooks: Playbook[];
  suppliers: SupplierProfile[];
  maturity: MaturityState | null;
  /** Claude-generated scenarios (replaces the old cowork-data.js bridge file). */
  aiScenarios: Scenario[];
  /** Latest AI coaching note, shown on the dashboard. */
  coaching: CoachingNote | null;
}

/** Standard error envelope every API route returns on failure. */
export interface ApiError {
  error: string;
}
