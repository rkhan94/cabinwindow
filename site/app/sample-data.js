// SAMPLE DATA for the app prototype. Every fare here is made up and every screen
// that shows it says "Sample data". Statuses and buying windows below were produced by
// the real rules in src/lib (drop.js, window.js); test/app-sample.test.js checks they still match.

import { allianceMembers } from "./airlines.js";

export const NOW = Date.parse("2026-12-07T12:00:00Z");
const HOUR = 3600e3;

// Made-up price history: `perDay` checks a day for `days` days, wobbling around `base`.
function history({ base, days, perDay = 3, seed = 1, wobble = 0.04 }) {
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out = [];
  for (let i = days * perDay; i >= 1; i--) {
    const t = NOW - (i * 24 * HOUR) / perDay;
    const price = Math.round(base * (1 + (rand() * 2 - 1) * wobble) / 10) * 10;
    out.push({ price, seenAt: new Date(t).toISOString() });
  }
  return out;
}

export const WATCHES = [
  {
    id: "den-isb",
    kind: "route", cabin: "economy",
    from: "DEN", fromCity: "Denver", to: "ISB", toCity: "Islamabad",
    when: "Any dates in March", trip: "Round trip",
    price: 1180, target: null,
    history: history({ base: 1420, days: 30, seed: 19 }),
    pastDropHours: [4, 6, 9, 11, 14, 18, 22, 30],
    seatsLeft: null, seatsSource: null,
    lastCheckedMin: 22,
    status: "drop", usual: 1410,
    window: { status: "estimate", hours: 12.5, confidence: "low", basedOn: 8, text: "About 13 hours. Confidence: low. An estimate, not a guarantee." },
    source: "sample",
  },
  {
    id: "den-lhr",
    kind: "route", cabin: "business",
    from: "DEN", fromCity: "Denver", to: "LHR", toCity: "London",
    when: "Any dates in March", trip: "Round trip, nonstop",
    airlines: { mode: "only", codes: allianceMembers("oneworld") },
    price: 2640, target: null,
    history: history({ base: 4870, days: 30, seed: 7 }),
    pastDropHours: [3, 5, 6, 7, 8, 8, 9, 9, 9, 10, 11, 12, 14, 16, 20, 26, 31, 40],
    seatsLeft: 6, seatsSource: "seat map",
    lastCheckedMin: 12,
    status: "drop", usual: 4840,
    window: { status: "estimate", hours: 9.5, confidence: "medium", basedOn: 18, text: "About 10 hours. Confidence: medium. An estimate, not a guarantee." },
    source: "sample",
  },
  {
    id: "den-nrt",
    kind: "route", cabin: "business",
    from: "DEN", fromCity: "Denver", to: "NRT", toCity: "Tokyo",
    when: "Any dates, April to June", trip: "Round trip",
    price: 6050, target: null,
    history: history({ base: 6200, days: 30, seed: 3 }),
    pastDropHours: [12, 20, 26, 30, 41, 55, 70],
    seatsLeft: null, seatsSource: null,
    lastCheckedMin: 34,
    status: "normal", usual: 6200,
    window: { status: "estimate", hours: 30, confidence: "low", basedOn: 7, text: "About 30 hours. Confidence: low. An estimate, not a guarantee." },
    source: "sample",
  },
  {
    id: "lh-481",
    kind: "flight", cabin: "business",
    flight: "LH 481", date: "Sun 14 Feb 2027",
    from: "DEN", fromCity: "Denver", to: "MUC", toCity: "Munich",
    when: "Sun 14 Feb 2027, departs 4:40 pm", trip: "One way, this flight only",
    price: 2890, target: 3000,
    history: history({ base: 3350, days: 4, seed: 11 }),
    pastDropHours: [6, 14, 22],
    seatsLeft: 4, seatsSource: "seat map",
    lastCheckedMin: 5,
    status: "target", usual: null,
    window: { status: "not-enough-history", hours: null, confidence: null, basedOn: 3, text: "Not enough history yet" },
    tracking: {
      state: "scheduled",
      steps: ["Scheduled", "Check-in open", "Boarding", "Departed", "Landed"],
      current: 0,
      gate: "B32", terminal: "B",
      departs: "4:40 pm", arrives: "9:55 am +1",
      delayMin: 0,
    },
    source: "sample",
  },
  {
    id: "den-cdg",
    kind: "route", cabin: "business",
    from: "DEN", fromCity: "Denver", to: "CDG", toCity: "Paris",
    when: "Any dates in May", trip: "Round trip",
    price: 5120, target: null,
    history: history({ base: 5200, days: 1, perDay: 2, seed: 5 }),
    pastDropHours: [],
    seatsLeft: null, seatsSource: null,
    lastCheckedMin: 48,
    status: "not-enough-history", usual: null,
    window: { status: "not-enough-history", hours: null, confidence: null, basedOn: 0, text: "Not enough history yet" },
    source: "sample",
  },
];

// ---------- Trips: flights you're booked on (sample) ----------
// One in the air now (for the live map), one leaving Denver tonight with check-in open
// (for security lines and the upgrade watch). Every number is made up and labelled.
const MINUTE = 60e3;
export const TRIPS = [
  {
    id: "lh-480",
    flight: "LH 480", from: "MUC", fromCity: "Munich", to: "DEN", toCity: "Denver",
    cabin: "business", paid: null,
    departs: NOW - 5 * HOUR - 10 * MINUTE, arrives: NOW + 5 * HOUR + 35 * MINUTE,
    departsText: "11:50 am Munich", arrivesText: "10:35 am Denver",
    status: "In the air", delayMin: 0, gate: "B44", terminal: "B",
    position: { altitudeFt: 37000, speedMph: 562, updatedMin: 1 },
    upgrade: null,
    source: "sample",
  },
  {
    id: "ua-452",
    flight: "UA 452", from: "DEN", fromCity: "Denver", to: "FRA", toCity: "Frankfurt",
    cabin: "premium_economy", paid: 1650,
    departs: NOW + 13 * HOUR + 30 * MINUTE, arrives: NOW + 23 * HOUR + 50 * MINUTE,
    departsText: "6:30 pm Denver", arrivesText: "11:50 am +1 Frankfurt",
    status: "Check-in open", delayMin: 0, gate: "B27", terminal: "B",
    position: null,
    upgrade: { cabin: "business", price: 2830, seatsLeft: 3, seatsSource: "seat map", checkedMin: 25 },
    source: "sample",
  },
];

// Security wait at the airports in the sample trips. No wait-time source is chosen yet.
export const AIRPORT_LINES = {
  DEN: { minutes: 18, precheck: 6, updatedMin: 9, source: "sample" },
};
