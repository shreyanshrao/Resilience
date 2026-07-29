/* ============================================================================
   RESILIENCE BUILDER — Claude Cowork data bridge
   ============================================================================
   This is the ONE file Claude Cowork edits to power the app's AI features.
   The app loads it automatically (via <script src> — works even when you just
   double-click index.html, with no server). If this file is missing or broken,
   the app still runs on its 5 built-in scenarios.

   You normally never edit this by hand. Instead, open this project in Claude
   Cowork and ask, e.g.:
       "Generate 3 fresh scenarios for my Resilience Builder app."
   Cowork reads cowork/SCENARIO-SCHEMA.md and appends valid entries below.

   STRUCTURE
   ---------
   window.RB_COWORK = {
     scenarios: [ ...scenario objects... ],   // shown in Run Simulation & War-Game
     coaching:  { title: "...", body: "..." } // optional note shown on the dashboard
   }

   A scenario object (see cowork/SCENARIO-SCHEMA.md for the full spec):
     {
       id, type, focus, difficulty (1-3), supplier, component, city,
       metrics: { invDays, po, skus, window, fin: [low, high] },
       narrative,                       // may use {SUP} {COMP} {GEO} {PO} {INV} {WIN}
       rounds: [ {                      // 1-3 rounds
         id, prompt,
         options: [ {                   // 4-5 per round
           key, label, note, outcome, insight,
           cost,                        // % cost change  (+ is worse)
           lead,                        // lead-time days  (- is better)
           service,                     // % service change (+ is better)
           risk,                        // "Reduced" | "Neutral" | "Elevated" | "Critical"
           scores: { cost, service, lead, risk }   // each 0-100 (higher = better)
         } ]
       } ],
       bestPractices: [ "...", "..." ]
     }
   ============================================================================ */

window.RB_COWORK = {

  // Optional coaching note. Set to null, or { title, body } to show a card on the
  // dashboard and in Cowork Studio. Cowork can fill this in after reviewing a run.
  coaching: null,

  // Cowork-generated scenarios. One worked example ships here so you can see the
  // pipeline immediately (look for the "✦ Cowork" badge in Run Simulation).
  // Ask Cowork to add more — it appends to this array.
  scenarios: [
    {
      id: "cyber-3pl",
      type: "Logistics Cyberattack",
      focus: "cyber",
      difficulty: 3,
      supplier: "Vertex Logistics",
      component: "outbound fulfillment & WMS",
      city: "—",
      metrics: { invDays: 8, po: "$3.4M", skus: 64, window: 10, fin: ["$2.6M", "$8.5M"] },
      narrative:
        "{SUP}, the third-party logistics partner running your warehouse-management system across {GEO}, has been hit by a ransomware attack. Order data is encrypted, automated picking is down, and outbound shipments for {COMP} are frozen. You hold {INV} days of finished-goods cover against {PO} of orders due inside {WIN} days.",
      rounds: [
        {
          id: "r1",
          prompt: "Your 3PL's systems are down and shipments are frozen. Keep orders moving.",
          options: [
            {
              key: "failover",
              label: "Fail over to your secondary 3PL / backup distribution center",
              cost: 16, lead: -5, service: 12, risk: "Reduced",
              note: "Restores flow fast — if you pre-qualified a backup. Onboarding cold costs you days.",
              outcome: "Volume reroutes to your backup node within 48 hours and most committed orders ship on time at a freight premium.",
              insight: "A rehearsed failover is the difference between a 2-day and a 2-week outage. Reciprocal capacity earns its keep here.",
              scores: { cost: 60, service: 82, lead: 72, risk: 84 }
            },
            {
              key: "manual",
              label: "Switch affected sites to manual, paper-based picking",
              cost: 8, lead: -3, service: 8, risk: "Neutral",
              note: "Keeps the highest-priority lines moving without touching infected systems.",
              outcome: "Manual pick-and-pack keeps top-priority orders flowing at reduced throughput while IT contains the breach.",
              scores: { cost: 66, service: 74, lead: 70, risk: 60 }
            },
            {
              key: "dropship",
              label: "Bypass the DC and drop-ship from suppliers to top customers",
              cost: 18, lead: -2, service: 10, risk: "Neutral",
              note: "Protects key accounts; bypasses your value-add and kitting.",
              outcome: "Direct supplier-to-customer shipments protect your largest accounts, though margin and kitting quality slip.",
              scores: { cost: 54, service: 78, lead: 64, risk: 62 }
            },
            {
              key: "isolate",
              label: "Isolate everything and wait for forensic clearance",
              cost: 2, lead: 9, service: -16, risk: "Elevated",
              note: "Safest for data integrity; orders pile up.",
              outcome: "Containment protects data, but the shipping backlog grows and two key accounts escalate.",
              scores: { cost: 74, service: 42, lead: 40, risk: 50 }
            },
            {
              key: "pay",
              label: "Pay the ransom to restore systems quickly",
              cost: 22, lead: -4, service: 6, risk: "Critical",
              note: "Funds attackers, no guarantee of a clean restore, and carries legal/sanctions exposure.",
              outcome: "Payment buys partial decryption, but restore is incomplete, re-infection risk lingers, and legal exposure rises.",
              insight: "Paying rarely restores cleanly and invites repeat attacks. Tested offline backups make this option unnecessary.",
              scores: { cost: 40, service: 64, lead: 66, risk: 24 }
            }
          ]
        },
        {
          id: "r2",
          prompt: "Core systems are restored from backup, but the breach exposed how concentrated your fulfillment is. De-risk it.",
          options: [
            {
              key: "multi3pl",
              label: "Stand up a qualified second 3PL with reciprocal failover",
              cost: 12, lead: -2, service: 8, risk: "Reduced",
              note: "Removes the single point of failure in fulfillment.",
              outcome: "A second logistics partner with reciprocal failover removes your single-node dependency and shortens future recovery.",
              insight: "Fulfillment concentration is supplier concentration. Dual-node logistics is the structural fix.",
              scores: { cost: 62, service: 80, lead: 64, risk: 90 }
            },
            {
              key: "harden",
              label: "Fund cyber hardening + immutable offline backups across partners",
              cost: 14, lead: 2, service: 4, risk: "Reduced",
              note: "Attacks the root cause; needs partner cooperation.",
              outcome: "Segmented networks and tested offline backups across logistics partners sharply cut the blast radius of the next attack.",
              scores: { cost: 58, service: 68, lead: 56, risk: 86 }
            },
            {
              key: "contract",
              label: "Add cyber-resilience SLAs, breach-notice windows, and audit rights to 3PL contracts",
              cost: 4, lead: 1, service: 3, risk: "Neutral",
              note: "Cheap governance lever; only as good as enforcement.",
              outcome: "Contractual SLAs and audit rights raise the floor on partner security, but enforcement and verification still take effort.",
              scores: { cost: 72, service: 64, lead: 60, risk: 70 }
            },
            {
              key: "resume",
              label: "Resume normal operations and move on",
              cost: 0, lead: 0, service: 0, risk: "Critical",
              note: "No structural change — the exposure remains.",
              outcome: "Operations normalize, but the same single-node, under-hardened exposure remains for the next attacker.",
              scores: { cost: 80, service: 58, lead: 60, risk: 24 }
            }
          ]
        }
      ],
      bestPractices: [
        "Keep offline, immutable backups of WMS and order data — and rehearse restoring from them.",
        "Qualify a secondary 3PL or backup DC with reciprocal failover before an outage hits.",
        "Write cyber-resilience SLAs, breach-notification windows, and audit rights into logistics contracts.",
        "Run a tabletop exercise on a logistics-systems outage so manual fallback is muscle memory, not improvisation."
      ]
    }
  ]
};
