// Drop Clock: how long will this lower price last, and how sure are we?
//
// 1. Survival analysis (Kaplan-Meier) over past drops on the route and cabin. Drops that are
//    still running count as "lasted at least this long", so long drops aren't ignored.
// 2. Each past drop is weighted by how much it looked like today's: how deep it was, how many
//    seats were left, how far from departure. Similar drops count fully, different ones barely.
// 3. The window is a high-probability one (owner, 7 Dec 2026): it ends at the last point where at
//    least 8 in 10 similar drops were still running, not at the halfway point.
// 4. Confidence comes from how many *similar* drops we've seen (the sum of the weights), using
//    the same thresholds as the approved window (5 / 15 / 30). Too few: "not enough history yet".
//
// Approved by the owner on 7 Dec 2026 as the window to buy, in place of the simple median in
// window.js. The simple method is kept: windowRecord() stores both answers for every drop so they
// can be checked against how long the drop really lasted once real fares arrive. See docs/drop-model.md.
import { WINDOW_RULES, describe, estimateWindow } from "./window.js";

// The window ends where the chance the price is still there would fall below this.
export const SURE = 0.8;

// How far apart two drops can be and still count as "similar" (one step = weight falls to about 0.6).
export const SIMILAR = { depth: 0.08, logDaysOut: 0.5, seats: 3 };

/** Weight of a past drop for today's drop: 1 = just like it, near 0 = nothing like it. */
export function similarity(past, now) {
  let d2 = 0;
  if (typeof past.depth === "number" && typeof now.depth === "number") d2 += ((past.depth - now.depth) / SIMILAR.depth) ** 2;
  if (typeof past.daysOut === "number" && typeof now.daysOut === "number") {
    d2 += ((Math.log1p(past.daysOut) - Math.log1p(now.daysOut)) / SIMILAR.logDaysOut) ** 2;
  }
  if (typeof past.seatsLeft === "number" && typeof now.seatsLeft === "number") d2 += ((past.seatsLeft - now.seatsLeft) / SIMILAR.seats) ** 2;
  return Math.exp(-d2 / 2);
}

/**
 * Weighted Kaplan-Meier survival curve.
 * @param {{hours:number, ended:boolean, w:number}[]} drops
 * @returns {(t:number)=>number} chance the lower price is still there after t hours
 */
export function survival(drops) {
  const times = [...new Set(drops.filter((d) => d.ended).map((d) => d.hours))].sort((a, b) => a - b);
  const steps = [];
  let s = 1;
  for (const t of times) {
    const atRisk = drops.filter((d) => d.hours >= t).reduce((sum, d) => sum + d.w, 0);
    const endedNow = drops.filter((d) => d.ended && d.hours === t).reduce((sum, d) => sum + d.w, 0);
    if (atRisk > 0) s *= 1 - endedNow / atRisk;
    steps.push([t, s]);
  }
  return (t) => { let v = 1; for (const [time, val] of steps) { if (time <= t) v = val; else break; } return v; };
}

const round = (x) => Math.round(x * 100) / 100;

/** A chance in plain words. Never "0 in 10" or "10 in 10": we are never that sure either way. */
export function chanceWords(p) {
  const tenths = Math.round(p * 10);
  if (tenths < 1) return "less than 1 in 10";
  if (tenths > 9) return "more than 9 in 10";
  return `${tenths} in 10`;
}

/**
 * @param {{past:{hours:number, ended:boolean, depth?:number, seatsLeft?:number|null, daysOut?:number}[],
 *          now:{depth?:number, seatsLeft?:number|null, daysOut?:number}}} input
 */
export function dropClock({ past = [], now = {} }) {
  const valid = past.filter((d) => typeof d.hours === "number" && Number.isFinite(d.hours) && d.hours > 0);
  const finished = valid.filter((d) => d.ended);
  if (finished.length < WINDOW_RULES.low) {
    return { status: "not-enough-history", hours: null, atLeast: null, under: null, confidence: null, basedOn: finished.length, chances: null, text: "Not enough history yet", chanceText: "" };
  }

  // Weight by similarity; if too few similar drops, fall back to all drops equally, at low confidence.
  let drops = valid.map((d) => ({ ...d, w: similarity(d, now) }));
  let similar = drops.filter((d) => d.ended).reduce((sum, d) => sum + d.w, 0);
  let confidence = similar >= WINDOW_RULES.high ? "high" : similar >= WINDOW_RULES.medium ? "medium" : similar >= WINDOW_RULES.low ? "low" : null;
  if (!confidence) { drops = valid.map((d) => ({ ...d, w: 1 })); similar = finished.length; confidence = "low"; }

  const S = survival(drops);
  const eventTimes = [...new Set(drops.filter((d) => d.ended && d.w > 1e-6).map((d) => d.hours))].sort((a, b) => a - b);
  const sure = eventTimes.filter((t) => S(t) >= SURE - 1e-9); // times where at least 8 in 10 were still there
  const atLeast = sure.length === eventTimes.length; // never fell below 8 in 10 in what we've seen
  const under = sure.length === 0; // even the first drops to end took it below 8 in 10
  const hours = atLeast ? Math.max(...valid.map((d) => d.hours)) : under ? eventTimes[0] : sure[sure.length - 1];
  const chances = { 2: round(S(2)), 6: round(S(6)), 12: round(S(12)), 24: round(S(24)) };
  const plain = describe(hours).replace(/^About /, "").toLowerCase();
  const head = atLeast ? `More than ${plain}` : under ? `Under ${plain}` : describe(hours);

  return {
    status: "estimate", hours, atLeast, under, confidence, basedOn: Math.round(similar), chances,
    text: `${head}. Confidence: ${confidence}. An estimate, not a guarantee.`,
    chanceText: `Still there in 2 hours: ${chanceWords(chances[2])}. In 12 hours: ${chanceWords(chances[12])}.`,
  };
}

/**
 * Both answers for one drop, side by side, plus a blank for how long it really lasted
 * (filled in when the drop ends). This is what we'll compare once real fares arrive.
 */
export function windowRecord({ past = [], now = {} }) {
  const dc = dropClock({ past, now });
  const simple = estimateWindow(past.filter((d) => d.ended).map((d) => d.hours));
  return {
    dropClock: { hours: dc.hours, atLeast: dc.atLeast, under: dc.under, confidence: dc.confidence, chances: dc.chances },
    simple: { hours: simple.hours, confidence: simple.confidence },
    actualHours: null,
  };
}
