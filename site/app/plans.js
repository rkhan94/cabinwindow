// Subscription plans. Prices approved by the owner on 7 Dec 2026; not on sale until there is a company and payments.
// test/plans.test.js checks every paid plan's price covers its expected Duffel cost.

export const PLAN_STATUS = "Proposed prices, not on sale yet. Join the waitlist to hear when plans open.";

// Cost model (estimates; see docs/data-sources.md).
export const COSTS = {
  perSearch: 0.005,      // Duffel's published price per search beyond the free allowance
  searchesPerWatch: 240, // about 4 date pairs x 2 checks a day x 30 days
  sharedShare: 0.5,      // assume about half of watches are on routes other subscribers already watch
  cardPercent: 0.029,    // typical card fee
  cardFixed: 0.30,
};

export const PLANS = [
  {
    id: "free", name: "Free", monthly: 0, yearly: 0, watches: 1,
    pitch: "Try it on one route.",
    features: ["1 route watch", "Daily summary email", "Buying window on every deal"],
  },
  {
    id: "plus", name: "Plus", monthly: 6, yearly: 48, watches: 3, recommended: true,
    pitch: "For a few routes you fly every year.",
    features: ["3 watches, routes or exact flights", "Instant alerts the moment a fare drops", "Buying window and seats left", "Pause, quiet hours, only-big-drops"],
  },
  {
    id: "pro", name: "Pro", monthly: 12, yearly: 96, watches: 10,
    pitch: "For frequent flyers and small teams.",
    features: ["10 watches, routes or exact flights", "Everything in Plus", "Trips: live status and map, security lines, upgrade watch", "Checks more often on your routes"],
  },
];

export const yearlySaving = (p) => Math.round(p.monthly * 12 - p.yearly);

/** Expected monthly cost of one subscriber on this plan using all their watches. */
export function expectedMonthlyCost(p) {
  const data = p.watches * COSTS.searchesPerWatch * COSTS.perSearch * (1 - COSTS.sharedShare);
  const card = p.monthly ? p.monthly * COSTS.cardPercent + COSTS.cardFixed : 0;
  return data + card;
}

// Free plan: one summary email a day, at 8 am Denver time.
export const SUMMARY_HOUR = 8;
export const SUMMARY_TZ = "America/Denver";

/** Hours between a drop being spotted and the next free daily summary. */
export function freeDelayHours(spottedAt) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: SUMMARY_TZ, hour: "numeric", minute: "numeric", hourCycle: "h23" })
    .formatToParts(new Date(spottedAt));
  const h = Number(parts.find((p) => p.type === "hour").value), m = Number(parts.find((p) => p.type === "minute").value);
  let d = SUMMARY_HOUR - (h + m / 60);
  if (d <= 0) d += 24;
  return Math.round(d * 100) / 100;
}
