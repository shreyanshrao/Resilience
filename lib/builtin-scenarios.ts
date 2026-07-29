/**
 * The five built-in disruption scenarios, ported verbatim from the original
 * static app (web-app-legacy/index.html). This is deterministic content:
 * the engine treats these exactly like Claude-generated scenarios, they are
 * simply always present and never regenerated.
 */
import type { Scenario } from "./types";

const RAW: Scenario[] = [
{
  id:"port", type:"Port Closure", focus:"logistics", difficulty:1,
  supplier:"SupplyCore Ltd.", component:"electronic control modules", city:"Linhai",
  metrics:{invDays:11, po:"$2.3M", skus:47, window:18, fin:["$1.8M","$4.5M"]},
  narrative:"Your primary logistics hub at the Port of {CITY} ({GEO}) has been shut down indefinitely after a labor strike. {SUP}, your Tier-1 supplier for {COMP}, cannot ship pending orders totaling {PO}. Current safety stock lasts {INV} days. Air-freight capacity out of the region is limited and Q3 production commitments are at risk.",
  rounds:[
    { id:"r1", prompt:"The hub is closed indefinitely. How do you protect the next "+18+" days of production?",
      options:[
        {key:"air", label:"Activate an air-freight bridge for critical SKUs", cost:25, lead:-14, service:15, risk:"Neutral",
         note:"Protects the highest-priority lines fast, at a steep freight premium.",
         outcome:"Air bridge secured for your top 12 SKUs. About 78% of at-risk production is protected, but the freight premium compresses category margin this quarter.",
         insight:"Air capacity out of the region is tight. Lock your allocation now, before competitors absorb it.",
         scores:{cost:45,service:90,lead:88,risk:62}},
        {key:"second", label:"Expedite-qualify a secondary regional supplier", cost:12, lead:-6, service:6, risk:"Reduced",
         note:"Reduces single-point dependency, but qualification under pressure adds quality risk.",
         outcome:"A secondary supplier is onboarded under expedited qualification. Partial volume flows within 9 days and your single-point dependency drops.",
         insight:"Dual-sourcing lowers structural risk, but fast-tracked qualification raises quality risk. Add incoming inspection on first lots.",
         scores:{cost:68,service:72,lead:66,risk:84}},
        {key:"reroute", label:"Reroute partial shipments via an alternate port + inland trucking", cost:9, lead:-7, service:7, risk:"Neutral",
         note:"Recovers a majority of volume at moderate cost.",
         outcome:"You reroute through an alternate port with inland trucking. Roughly 60% of volume is recovered at a moderate premium.",
         scores:{cost:72,service:74,lead:70,risk:64}},
        {key:"drawdown", label:"Draw down safety stock and hold", cost:0, lead:0, service:-10, risk:"Elevated",
         note:"Avoids spend now, but leaves you highly exposed if the closure extends.",
         outcome:"You burn buffer to avoid spend. Stock is now ~4 days. You are highly exposed if the closure runs long.",
         scores:{cost:88,service:48,lead:55,risk:38}},
        {key:"delay", label:"Delay customer orders by 3 weeks", cost:0, lead:21, service:-22, risk:"Elevated",
         note:"Zero direct cost, but customers and service KPIs absorb the hit.",
         outcome:"You negotiate pushouts. Two key accounts escalate and your service KPIs slip noticeably.",
         scores:{cost:85,service:30,lead:25,risk:45}}
      ]},
    { id:"r2", prompt:"Closure is now expected to last 6+ weeks and a second regional supplier reports congestion. Next move?",
      options:[
        {key:"outregion", label:"Diversify to an out-of-region (nearshore) source", cost:18, lead:-4, service:8, risk:"Reduced",
         note:"Attacks the root cause: geographic concentration.",
         outcome:"A nearshore source is brought online. Unit cost is higher, but geographic concentration falls and supply is durable.",
         insight:"This addresses the root cause, geographic concentration, rather than the symptom of one closed port.",
         scores:{cost:60,service:78,lead:64,risk:88}},
        {key:"doubleair", label:"Double the air-freight program", cost:30, lead:-16, service:14, risk:"Elevated",
         note:"Service stays high, but freight spend becomes material.",
         outcome:"Service is protected, but freight spend is now material and the CFO flags the margin impact.",
         scores:{cost:35,service:86,lead:90,risk:42}},
        {key:"ration", label:"Build a strategic buffer and ration allocation to top customers", cost:10, lead:2, service:4, risk:"Neutral",
         note:"Protects revenue concentration; smaller accounts slip.",
         outcome:"You allocate to your highest-margin accounts. Revenue concentration is protected; some smaller accounts slip.",
         scores:{cost:66,service:68,lead:58,risk:66}},
        {key:"hope", label:"Hold and wait for the port to reopen", cost:0, lead:14, service:-18, risk:"Critical",
         note:"A gamble with no mitigation.",
         outcome:"You gamble on reopening. The closure persists and you stock out on 9 SKUs.",
         scores:{cost:80,service:34,lead:30,risk:20}}
      ]}
  ],
  bestPractices:[
    "Pre-qualify out-of-region backup suppliers before disruption strikes (dual / multi-sourcing).",
    "Maintain a costed air-freight contingency plan with pre-negotiated capacity allocation.",
    "Segment SKUs by criticality and margin so scarce capacity is rationed rationally."
  ]
},
{
  id:"insolvency", type:"Tier-1 Supplier Insolvency", focus:"supplier", difficulty:2,
  supplier:"NorthBridge Components", component:"precision machined housings", city:"—",
  metrics:{invDays:21, po:"$3.1M", skus:33, window:30, fin:["$2.5M","$6.0M"]},
  narrative:"{SUP}, your sole Tier-1 supplier for {COMP} in {GEO}, has filed for insolvency protection. Deliveries are frozen and your tooling and IP are tied up in the proceedings. You hold {INV} days of stock against {PO} in open commitments.",
  rounds:[
    { id:"r1", prompt:"Your sole-source supplier is insolvent. Secure continuity.",
      options:[
        {key:"tooling", label:"Negotiate release of your tooling and WIP from the administrator", cost:14, lead:-3, service:10, risk:"Reduced",
         note:"Recovers the asset that makes re-sourcing fast.",
         outcome:"You negotiate release of your tooling and work-in-progress. Continuity is protected while you re-source.",
         insight:"Recovering tooling and IP is the critical lever in an insolvency. Without it, re-sourcing lead times balloon.",
         scores:{cost:58,service:82,lead:64,risk:80}},
        {key:"resource", label:"Emergency re-source to a new supplier", cost:22, lead:18, service:-8, risk:"Reduced",
         note:"Durable fix, but tooling transfer and PPAP add weeks.",
         outcome:"A new supplier is engaged, but tooling transfer and PPAP qualification add roughly 8 weeks. A bridge supply is still needed.",
         scores:{cost:52,service:55,lead:40,risk:76}},
        {key:"sweep", label:"Buy out remaining finished inventory at a premium", cost:16, lead:-1, service:6, risk:"Neutral",
         note:"Buys time; does not solve continuity.",
         outcome:"You sweep the remaining finished-goods inventory. It buys about 3 weeks but does not solve continuity.",
         scores:{cost:60,service:70,lead:62,risk:58}},
        {key:"finance", label:"Bridge-finance the supplier to keep the line running", cost:20, lead:-2, service:12, risk:"Elevated",
         note:"Keeps parts flowing, but deepens your exposure to a failing entity.",
         outcome:"You bridge-finance the supplier. Parts keep flowing short-term, but you are now tied to a distressed entity.",
         insight:"Financing a distressed sole-source can deepen exposure. Use it only as a time-boxed bridge with a defined exit.",
         scores:{cost:50,service:84,lead:66,risk:44}},
        {key:"wait", label:"Wait for the administrator to find a buyer", cost:0, lead:25, service:-20, risk:"Critical",
         note:"Cedes control of your timeline entirely.",
         outcome:"You wait for a buyer. Timelines slip badly and stockouts begin on critical lines.",
         scores:{cost:82,service:32,lead:26,risk:22}}
      ]},
    { id:"r2", prompt:"Continuity is bridged. How do you de-risk this category for the long term?",
      options:[
        {key:"dual", label:"Establish a qualified dual-source with reserved capacity", cost:12, lead:-2, service:6, risk:"Reduced",
         note:"Removes the structural single-source risk.",
         outcome:"You split the award and reserve capacity at a second source. The structural single-source risk is removed.",
         insight:"This is the best-practice exit from a sole-source dependency.",
         scores:{cost:64,service:74,lead:62,risk:90}},
        {key:"insource", label:"Vertically integrate and insource machining", cost:28, lead:10, service:4, risk:"Neutral",
         note:"Maximum control, but capex-heavy and slow.",
         outcome:"You insource machining. It gives control but is capex-heavy, slow to stand up, and dilutes focus.",
         scores:{cost:40,service:64,lead:50,risk:70}},
        {key:"single", label:"Sign a deeper contract with a single new supplier", cost:8, lead:-1, service:4, risk:"Elevated",
         note:"Cheaper, but recreates single-source risk under a new name.",
         outcome:"You consolidate with one new supplier. It is cheaper but recreates single-source risk under a new name.",
         scores:{cost:70,service:66,lead:60,risk:46}},
        {key:"buffer", label:"Hold a larger inventory buffer only", cost:6, lead:0, service:2, risk:"Neutral",
         note:"Cheap insurance, but does not fix dependency.",
         outcome:"You raise the inventory buffer. It is cheap insurance but does not address the underlying dependency.",
         scores:{cost:72,service:60,lead:58,risk:56}}
      ]}
  ],
  bestPractices:[
    "Retain ownership and recovery rights for tooling, fixtures, and IP in every supplier contract.",
    "Avoid sole-sourcing critical categories; keep a qualified secondary with reserved capacity.",
    "Monitor supplier financial health (credit scores, payment behavior) as an early-warning signal."
  ]
},
{
  id:"tariff", type:"Tariff & Trade Shock", focus:"trade", difficulty:2,
  supplier:"Meridian Industrial", component:"aluminum sub-assemblies", city:"—",
  metrics:{invDays:35, po:"$4.2M", skus:60, window:45, fin:["$3.0M","$9.0M"]},
  narrative:"A sudden 30% tariff has been imposed on {COMP} imported into your market from your primary sourcing region in {GEO}, effective in 30 days. Landed cost on {PO} of annual spend is about to jump materially.",
  rounds:[
    { id:"r1", prompt:"A 30% tariff lands in 30 days. Protect landed cost and continuity.",
      options:[
        {key:"forward", label:"Forward-buy and pre-position inventory before the tariff date", cost:9, lead:-2, service:6, risk:"Neutral",
         note:"Buys runway; raises cash and holding cost.",
         outcome:"You pull forward ~90 days of demand ahead of the tariff. Cash and holding cost rise, but you buy negotiating runway.",
         insight:"Forward-buying is a bridge, not a fix. Use the runway to re-source or re-engineer the input.",
         scores:{cost:64,service:72,lead:64,risk:60}},
        {key:"shift", label:"Shift sourcing to a non-tariffed country (near/friend-shore)", cost:14, lead:6, service:4, risk:"Reduced",
         note:"Structural fix; higher unit cost than pre-tariff but below tariffed landed cost.",
         outcome:"You qualify a supplier outside the tariff scope. Unit cost is above the old price but well below the tariffed landed cost, and exposure drops.",
         scores:{cost:60,service:66,lead:56,risk:86}},
        {key:"reclass", label:"Pursue tariff engineering, reclassification, and origin review", cost:4, lead:3, service:3, risk:"Neutral",
         note:"Legitimate partial relief; needs trade-compliance sign-off.",
         outcome:"Legitimate reclassification and origin optimization trim the effective duty. Partial relief, pending trade-compliance sign-off.",
         scores:{cost:74,service:64,lead:60,risk:62}},
        {key:"absorb", label:"Absorb the tariff and hold price", cost:30, lead:0, service:2, risk:"Elevated",
         note:"Protects customers short-term; margin compression is unsustainable.",
         outcome:"You absorb the duty. Category margin compresses ~30%, protecting customers short-term but unsustainably.",
         scores:{cost:28,service:62,lead:60,risk:44}},
        {key:"surcharge", label:"Pass the cost to customers via a surcharge", cost:30, lead:0, service:-10, risk:"Elevated",
         note:"Protects margin; price-sensitive accounts may leave.",
         outcome:"A surcharge protects margin, but two price-sensitive accounts begin shopping competitors.",
         scores:{cost:66,service:48,lead:60,risk:50}}
      ]},
    { id:"r2", prompt:"The tariff is confirmed permanent. Lock in a durable cost structure.",
      options:[
        {key:"dualregion", label:"Run a dual-region split (tariffed + non-tariffed) with volume flex", cost:10, lead:2, service:6, risk:"Reduced",
         note:"Hedges future trade volatility.",
         outcome:"A flexible dual-region split lets you shift volume as policy changes. You are hedged against future trade volatility.",
         insight:"Flexible dual-region sourcing is the durable hedge against an unpredictable trade environment.",
         scores:{cost:66,service:72,lead:62,risk:88}},
        {key:"migrate", label:"Fully migrate to a nearshore source", cost:16, lead:5, service:5, risk:"Reduced",
         note:"Simple and resilient; concentrates in one new region.",
         outcome:"You migrate fully to nearshore. Resilient and simpler to manage, though it concentrates volume in one new region.",
         scores:{cost:58,service:68,lead:56,risk:82}},
        {key:"redesign", label:"Redesign the product to substitute the tariffed input", cost:6, lead:20, service:3, risk:"Neutral",
         note:"High payoff, long lead via VA/VE.",
         outcome:"A value-engineering effort removes the tariffed input. High long-run payoff, but a long lead to qualify.",
         scores:{cost:62,service:62,lead:42,risk:64}},
        {key:"stay", label:"Stay and keep absorbing the duty", cost:28, lead:0, service:0, risk:"Critical",
         note:"No structural change; permanent margin drag.",
         outcome:"You make no structural change. The duty becomes a permanent margin drag and a competitive disadvantage.",
         scores:{cost:30,service:58,lead:60,risk:26}}
      ]}
  ],
  bestPractices:[
    "Map landed cost (including duties) by origin and keep qualified suppliers across trade blocs.",
    "Use forward-buying only as runway to a structural re-source or product redesign.",
    "Engage trade-compliance early; classification and origin rules can legitimately reduce duty."
  ]
},
{
  id:"material", type:"Critical Material Shortage", focus:"material", difficulty:3,
  supplier:"Helios Materials", component:"high-purity polymer resin", city:"—",
  metrics:{invDays:16, po:"$2.8M", skus:52, window:24, fin:["$2.2M","$7.0M"]},
  narrative:"A force-majeure event at a key upstream producer has cut global supply of {COMP} by roughly 40%. Supply is now rationed (allocation) across the industry and spot prices have spiked. You source through {SUP} and hold {INV} days of stock.",
  rounds:[
    { id:"r1", prompt:"Allocation is cut 40% industry-wide. Secure supply for critical lines.",
      options:[
        {key:"lock", label:"Lock a long-term allocation contract at a premium", cost:20, lead:-3, service:12, risk:"Reduced",
         note:"Certainty of supply at a higher price.",
         outcome:"You secure guaranteed allocation. The premium hurts, but supply certainty through the shortage is locked in.",
         insight:"In allocation markets, certainty of supply usually beats chasing a lower spot price.",
         scores:{cost:52,service:84,lead:66,risk:82}},
        {key:"sub", label:"Qualify an alternate / substitute material grade", cost:8, lead:14, service:4, risk:"Neutral",
         note:"Reduces dependence; burns testing time.",
         outcome:"Engineering qualifies a substitute grade. It reduces dependence on the constrained material but burns ~14 days of testing.",
         scores:{cost:66,service:62,lead:46,risk:66}},
        {key:"spot", label:"Chase supply on the open spot market", cost:34, lead:-6, service:8, risk:"Elevated",
         note:"Fast but volatile, with no certainty.",
         outcome:"You chase spot supply. Pricing is volatile, fills are partial, and there is no certainty of continuity.",
         scores:{cost:26,service:76,lead:72,risk:40}},
        {key:"triage", label:"Prioritize high-margin SKUs and suspend low-margin lines", cost:2, lead:3, service:-6, risk:"Neutral",
         note:"Protects profit; some customers affected.",
         outcome:"You triage production to protect profit. Low-margin lines idle and some customers are affected.",
         scores:{cost:74,service:56,lead:58,risk:60}},
        {key:"nothing", label:"Run on the existing buffer and wait", cost:0, lead:10, service:-16, risk:"Critical",
         note:"No action; high stockout risk.",
         outcome:"You run on buffer and wait. As the shortage holds, stockouts begin and service falls sharply.",
         scores:{cost:80,service:34,lead:32,risk:22}}
      ]},
    { id:"r2", prompt:"A second producer signals downtime; the shortage may extend two quarters and a key customer threatens to dual-source away from you. Act.",
      options:[
        {key:"coinvest", label:"Multi-source allocation + bring a key customer into a joint supply commitment", cost:16, lead:-2, service:12, risk:"Reduced",
         note:"Locks demand and supply together.",
         outcome:"You bring a strategic customer into a joint supply commitment across multiple sources. Demand and supply are locked together.",
         insight:"Collaborative, multi-tier resilience can turn a defection threat into a stickier customer relationship.",
         scores:{cost:58,service:86,lead:64,risk:88}},
        {key:"suball", label:"Accelerate substitute qualification across the portfolio", cost:10, lead:12, service:6, risk:"Reduced",
         note:"Durable independence; engineering-heavy.",
         outcome:"You roll the substitute material across the portfolio. Durable independence from the constrained input, at an engineering cost.",
         scores:{cost:62,service:66,lead:48,risk:78}},
        {key:"spotheavy", label:"Lean heavily on the spot market", cost:36, lead:-4, service:6, risk:"Critical",
         note:"Unsustainable cost and exposure.",
         outcome:"Heavy spot reliance keeps some lines running but at unsustainable cost and exposure.",
         scores:{cost:24,service:72,lead:66,risk:28}},
        {key:"accept", label:"Ration tightly and accept losing the customer", cost:2, lead:4, service:-14, risk:"Elevated",
         note:"Protects cost; loses strategic revenue.",
         outcome:"You ration tightly and let the account go. Cost is protected, but you lose strategic revenue and reference value.",
         scores:{cost:72,service:40,lead:54,risk:48}}
      ]}
  ],
  bestPractices:[
    "In allocation markets, prioritize certainty (contracted allocation) over chasing volatile spot prices.",
    "Pre-qualify substitute materials and grades so engineering can pivot quickly under shortage.",
    "Ration scarce inputs deliberately using SKU criticality x margin, not reactively."
  ]
},
{
  id:"surge", type:"Demand Surge", focus:"demand", difficulty:2,
  supplier:"Cascade Fulfillment", component:"finished-goods capacity", city:"—",
  metrics:{invDays:9, po:"$1.6M", skus:80, window:14, fin:["$1.5M","$5.0M"]},
  narrative:"An unexpected viral moment has driven demand to ~3x forecast in two weeks. Your supplier and fulfillment capacity (via {SUP}) are not sized for it. With {INV} days of stock, stockouts are imminent and competitors are circling.",
  rounds:[
    { id:"r1", prompt:"Demand is 3x forecast. Capture the upside without breaking the chain.",
      options:[
        {key:"expedite", label:"Buy expedited supplier capacity + premium freight", cost:22, lead:-10, service:16, risk:"Neutral",
         note:"Captures the surge; unit margin falls.",
         outcome:"You buy expedited capacity and freight. You capture most of the surge; per-unit margin falls but revenue jumps.",
         insight:"In a demand surge, protecting availability usually outweighs unit-margin, within reason.",
         scores:{cost:48,service:88,lead:84,risk:58}},
        {key:"allocate", label:"Allocate to highest-value channels and cap the rest", cost:4, lead:2, service:4, risk:"Neutral",
         note:"Protects brand and margin; leaves volume on the table.",
         outcome:"You ration to high-margin channels. Brand and margin are protected, but you leave some volume on the table.",
         scores:{cost:70,service:66,lead:60,risk:64}},
        {key:"cm2", label:"Onboard a second contract manufacturer fast", cost:16, lead:9, service:8, risk:"Reduced",
         note:"Durable capacity; helps the next wave most.",
         outcome:"You stand up a second contract manufacturer. It builds durable capacity and helps the next wave more than this one.",
         scores:{cost:58,service:70,lead:52,risk:80}},
        {key:"price", label:"Raise price to dampen demand", cost:2, lead:0, service:-6, risk:"Elevated",
         note:"Cools demand; brand-risk on a viral moment.",
         outcome:"You raise price to match supply. Demand cools, but you risk backlash during a viral moment.",
         scores:{cost:68,service:50,lead:60,risk:48}},
        {key:"plan", label:"Hold to plan and accept stockouts", cost:0, lead:6, service:-22, risk:"Critical",
         note:"Cedes the moment to competitors.",
         outcome:"You hold to plan. Stockouts spread and competitors capture the demand you created.",
         scores:{cost:82,service:28,lead:40,risk:30}}
      ]},
    { id:"r2", prompt:"The surge is sustaining, not a spike. Build durable capacity before rivals lock up suppliers.",
      options:[
        {key:"reserve", label:"Reserve capacity across two suppliers + demand-shaping", cost:12, lead:-2, service:12, risk:"Reduced",
         note:"Converts the spike response into resilient capacity.",
         outcome:"You reserve flexible capacity across two suppliers and shape demand. The spike response becomes durable, diversified capacity.",
         insight:"Turning a spike response into reserved, diversified capacity is the resilient play.",
         scores:{cost:62,service:84,lead:64,risk:86}},
        {key:"expedite2", label:"Keep paying expedite premiums", cost:24, lead:-8, service:12, risk:"Elevated",
         note:"Service stays high; cost structure is fragile.",
         outcome:"You keep expediting. Service stays high but the cost structure is fragile and exposed.",
         scores:{cost:40,service:82,lead:80,risk:44}},
        {key:"singlecm", label:"Sign one large single-CM volume deal", cost:6, lead:0, service:8, risk:"Elevated",
         note:"Good price; recreates concentration.",
         outcome:"A single large CM deal secures good pricing but recreates capacity concentration risk.",
         scores:{cost:72,service:72,lead:62,risk:46}},
        {key:"throttle", label:"Throttle marketing to match supply", cost:-4, lead:0, service:2, risk:"Neutral",
         note:"Protects ops; caps growth.",
         outcome:"You slow demand generation to fit supply. Operations stabilize, but you cap growth and momentum.",
         scores:{cost:78,service:58,lead:60,risk:62}}
      ]}
  ],
  bestPractices:[
    "Pre-negotiate surge / flex-capacity clauses with suppliers and 3PLs before you need them.",
    "Use channel and customer segmentation to direct scarce stock to the highest strategic value.",
    "Convert a sustained surge into reserved, diversified capacity rather than perpetual expedite premiums."
  ]
}
];

export const BUILTIN_SCENARIOS: Scenario[] = RAW.map((s) => ({ ...s, source: "builtin" as const }));

/** Industry options offered during onboarding. */
export const INDUSTRIES = [
  "Automotive Components",
  "Consumer Electronics",
  "Food & Beverage",
  "Pharmaceuticals & Medical",
  "Retail & Apparel",
  "Industrial Equipment",
];

/** Primary supply-chain geography options offered during onboarding. */
export const GEOGRAPHIES = [
  "Asia-Pacific",
  "Eastern Europe",
  "North America",
  "Western Europe",
  "Latin America",
  "Middle East & Africa",
];

/** Current-posture options offered during onboarding (segmented control). */
export const POSTURES = [
  { key: "Lean/Reactive", label: "Lean / Reactive", desc: "Cost-optimized, minimal buffers, limited backup sourcing." },
  { key: "Moderate/Developing", label: "Moderate / Developing", desc: "Some buffers and secondary suppliers; ad-hoc playbooks." },
  { key: "Mature/Proactive", label: "Mature / Proactive", desc: "Diversified sourcing, monitored risk, rehearsed playbooks." },
];

/**
 * Names of the built-ins, passed to Claude so generated scenarios stay distinct.
 */
export const BUILTIN_TYPE_NAMES = BUILTIN_SCENARIOS.map((s) => s.type);
