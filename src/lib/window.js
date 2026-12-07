// The buying window: how long a drop is likely to last, estimated from how long
// past drops on the same route lasted. Always an estimate with a confidence level;
// with too little history, no window is given at all (CLAUDE.md rule 2).
import { median } from "./drop.js";

export const WINDOW_RULES = { low: 5, medium: 15, high: 30 }; // past drops needed per confidence level

export function describe(hours) {
  if (hours < 1) return "Under an hour";
  if (hours < 48) {
    const h = Math.round(hours);
    return `About ${h} hour${h === 1 ? "" : "s"}`;
  }
  return `About ${Math.round(hours / 24)} days`;
}

/**
 * @param {number[]} pastDropHours lengths of past drops on this route, in hours
 */
export function estimateWindow(pastDropHours = []) {
  const valid = pastDropHours.filter((h) => typeof h === "number" && Number.isFinite(h) && h > 0);
  if (valid.length < WINDOW_RULES.low) {
    return { status: "not-enough-history", hours: null, confidence: null, basedOn: valid.length, text: "Not enough history yet" };
  }
  const confidence = valid.length >= WINDOW_RULES.high ? "high" : valid.length >= WINDOW_RULES.medium ? "medium" : "low";
  const hours = median(valid);
  return {
    status: "estimate",
    hours,
    confidence,
    basedOn: valid.length,
    text: `${describe(hours)}. Confidence: ${confidence}. An estimate, not a guarantee.`,
  };
}
