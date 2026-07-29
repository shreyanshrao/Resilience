/**
 * ============================================================================
 * PROMPT FILE — "Generate scenarios"
 * ============================================================================
 * Controls:  AI Studio → Generate Scenarios / Make It Harder / Themed Set
 * Used by:   app/api/scenarios/generate/route.ts
 *
 * YOU CAN EDIT EVERY STRING IN THIS FILE. Change the tone, add industry
 * jargon, tighten the realism rules, ask for more rounds — none of it touches
 * app logic. The only hard requirement is that the prompt keeps asking Claude
 * for the same JSON shape (an array of scenario objects, in one fenced ```json
 * block), because the route parses that JSON and validates it with
 * lib/normalize.ts before it reaches the UI.
 *
 * If Claude returns something malformed, the normalizer drops or clamps the bad
 * parts instead of crashing — but you will get fewer scenarios back, so keep
 * the schema section below intact when you edit.
 *
 * The canonical field-by-field scenario spec lives in docs/SCENARIO-SCHEMA.md.
 * ============================================================================
 */

export type GenerateMode = "standard" | "harder" | "themed";

export interface GenerateParams {
  industry: string;
  geo: string;
  posture: string;
  mode: GenerateMode;
  /** Free-text focus area, only used when mode === "themed". */
  theme?: string;
  /** ids + type names already in the app, so Claude avoids duplicates. */
  existing: { ids: string[]; types: string[] };
  /** How many scenarios to produce. Defaults to 3. */
  count?: number;
}

/* -------------------------------------------------------------------------- */
/* SYSTEM PROMPT — who Claude is for this feature.                            */
/* -------------------------------------------------------------------------- */

export const SYSTEM_PROMPT = `You are the scenario designer for "Resilience Builder", a supply-chain war-gaming console used by procurement and supply-chain leaders to rehearse disruption response.

Your job is to write realistic, decision-rich disruption scenarios as strict JSON.

How you work:
1. FIRST, use web search to ground the scenario in what is actually happening in this industry and region right now — real disruption patterns, live trade/tariff conditions, current freight and commodity dynamics, recent supplier or logistics events. Do not invent market conditions that contradict current reality.
2. THEN output the scenarios.

Quality bar:
- Every option must be a genuine trade-off. The cheapest option must never also be the safest.
- Include exactly one "do nothing / wait" option per round: cheap on cost, poor on service and risk (usually "Critical").
- Include at least one structural fix per scenario (dual-sourcing, nearshoring, reserved capacity): higher cost or lead time, best risk score.
- The optimal path (highest weighted composite each round) must be a defensible right answer, not obvious from cost alone.
- Round 2 escalates or reveals new information.
- Keep narrative, prompt, note, outcome and insight concise and concrete — one or two sentences each.
- Use real-sounding but FICTIONAL supplier company names. Never name a real company as a failing or insolvent supplier.

Output contract:
- Your final message must end with exactly one fenced code block tagged json containing a JSON ARRAY of scenario objects and nothing else inside it.
- No commentary inside the code block. No trailing commas. Valid JSON only.`;

/* -------------------------------------------------------------------------- */
/* SCHEMA BLOCK — the shape the route parses. Edit with care.                 */
/* -------------------------------------------------------------------------- */

const SCHEMA_BLOCK = `Each scenario object must have exactly this shape:

{
  "id": "climate-flood",              // unique lowercase-hyphen slug
  "type": "Climate Flood Shock",      // REQUIRED short title shown everywhere
  "focus": "climate",                 // tag: logistics | supplier | trade | material | demand | cyber | climate | labor | regulatory
  "difficulty": 2,                    // 1 (easy) .. 3 (hard)
  "supplier": "Delta Components",     // fictional named supplier
  "component": "molded enclosures",   // what they supply
  "city": "—",                        // place name, or "—"
  "metrics": {
    "invDays": 12,                    // days of safety stock (integer)
    "po": "$2.7M",                    // outstanding purchase orders (string)
    "skus": 38,                       // affected SKUs (integer)
    "window": 21,                     // decision window in days (integer)
    "fin": ["$2.0M", "$6.5M"]         // [low, high] financial impact, two strings
  },
  "narrative": "One short paragraph setting the scene.",
  "rounds": [
    {
      "id": "r1",
      "prompt": "The decision the player faces this round.",
      "options": [
        {
          "key": "reroute",                    // short unique key within the round
          "label": "Shift volume to your qualified backup plant",
          "note": "What the player should weigh before choosing.",
          "outcome": "What happens after choosing.",
          "insight": "Optional extra coaching tip.",
          "cost": 14,                          // % cost change, + = worse. Range -50..60
          "lead": -4,                          // lead-time days, - = faster. Range -60..60
          "service": 8,                        // % service change, + = better. Range -40..40
          "risk": "Reduced",                   // "Reduced" | "Neutral" | "Elevated" | "Critical"
          "scores": { "cost": 60, "service": 80, "lead": 70, "risk": 86 }  // each 0-100, higher = better
        }
      ]
    }
  ],
  "bestPractices": ["3-4 takeaways for this disruption type."]
}

Scoring model you are designing against — the player's resilience score is:
  cost x 0.30 + service x 0.30 + lead x 0.20 + risk x 0.20   (each sub-score 0-100)

Hard requirements:
- Exactly 2 rounds per scenario.
- 4 to 5 options per round. Fewer than 2 valid options and the round is discarded.
- All four "scores" values present on every option, 0-100.
- "narrative" may use these tokens, which the app substitutes at runtime:
  {SUP} supplier, {COMP} component, {CITY} city, {GEO} the player's region,
  {IND} the player's industry, {PO} metrics.po, {INV} metrics.invDays,
  {SKU} metrics.skus, {WIN} metrics.window, {FINLO}/{FINHI} metrics.fin.`;

/* -------------------------------------------------------------------------- */
/* MODE-SPECIFIC INSTRUCTIONS — the three buttons in AI Studio.               */
/* -------------------------------------------------------------------------- */

const MODE_INSTRUCTIONS: Record<GenerateMode, (p: GenerateParams) => string> = {
  standard: () =>
    `Generate fresh, realistic supply-chain disruption scenarios spanning a mix of difficulty levels (1-3) and a mix of focus areas.`,

  harder: () =>
    `Generate ESCALATION-LEVEL-3 scenarios only (set "difficulty": 3 on every one). Make them genuinely hard: multi-tier failures where the problem is at Tier-2 or Tier-3 rather than Tier-1, tighter inventory (single-digit invDays), compressed decision windows, and bigger financial exposure than a typical scenario. Every option should hurt somewhere — there is no clean escape.`,

  themed: (p) =>
    `Generate scenarios themed entirely around this focus area: "${p.theme ?? "general disruption"}". Every scenario must plausibly arise from that theme, and the "focus" field should reflect it. Research how this theme is currently affecting supply chains before writing.`,
};

/* -------------------------------------------------------------------------- */
/* USER PROMPT BUILDER                                                         */
/* -------------------------------------------------------------------------- */

export function buildUserPrompt(p: GenerateParams): string {
  const count = p.count ?? 3;
  const avoidTypes = p.existing.types.length
    ? p.existing.types.map((t) => `"${t}"`).join(", ")
    : "(none yet)";
  const avoidIds = p.existing.ids.length ? p.existing.ids.join(", ") : "(none yet)";

  return `${MODE_INSTRUCTIONS[p.mode](p)}

Produce exactly ${count} scenarios.

Tailor them to this player's context:
- Industry / category: ${p.industry}
- Primary supply-chain geography: ${p.geo}
- Current resilience posture: ${p.posture}

Ground the scenarios in CURRENT conditions. Search the web for what is happening right now in ${p.industry} supply chains sourcing from ${p.geo} — live trade policy, freight rates, capacity constraints, commodity and input availability, labor and regulatory pressure, recent disruption events. Reflect that reality in the narrative, the metrics, and the trade-offs. Do not simply reuse generic textbook examples.

These scenario TYPES already exist in the app — your scenarios must be clearly distinct from all of them:
${avoidTypes}

These scenario IDS are taken — pick different slugs:
${avoidIds}

${SCHEMA_BLOCK}

Now research the current situation, then return your final answer as a single fenced json code block containing a JSON array of exactly ${count} scenario objects.`;
}
