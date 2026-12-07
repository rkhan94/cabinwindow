// SAMPLE DATA for the app prototype. Every fare here is made up and every screen
// that shows it says "Sample data". Statuses and buying windows below were produced by
// the real rules in src/lib (drop.js, dropclock.js, window.js); test/app-sample.test.js checks
// they still match. `window` is Drop Clock, the high-probability window (what's shown); `simpleWindow` is the old median,
// kept beside it so the two can be compared once real fares arrive.

import { allianceMembers } from "./airlines.js";

export const NOW = Date.parse("2026-12-07T12:00:00Z");
const HOUR = 3600e3;

// A past drop: how long it lasted, and what it looked like (how deep, seats left, days to departure).
// ended: false means the price was still low when we stopped watching, so it lasted at least that long.
const D = (hours, depth, seatsLeft, daysOut, ended = true) => ({ hours, ended, depth, seatsLeft, daysOut });
const finished = (drops) => drops.filter((d) => d.ended).map((d) => d.hours);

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
    pastDrops: [D(4, .31, null, 40), D(6, .27, null, 55), D(9, .24, null, 70), D(11, .2, null, 90), D(14, .18, null, 110), D(18, .17, null, 95), D(22, .16, null, 120), D(30, .15, null, 140)],
    nowDrop: { depth: 0.16, seatsLeft: null, daysOut: 100 },
    seatsLeft: null, seatsSource: null,
    lastCheckedMin: 22,
    status: "drop", usual: 1410,
    window: { status: "estimate", hours: 9, atLeast: false, under: false, confidence: "low", basedOn: 5, chances: { 2: 1, 6: 0.96, 12: 0.7, 24: 0.15 }, text: "About 9 hours. Confidence: low. An estimate, not a guarantee.", chanceText: "Still there in 2 hours: more than 9 in 10. In 12 hours: 7 in 10." },
    simpleWindow: { status: "estimate", hours: 12.5, confidence: "low", basedOn: 8, text: "About 13 hours. Confidence: low. An estimate, not a guarantee." },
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
    pastDrops: [
      D(3, .52, 2, 21), D(5, .49, 3, 35), D(6, .47, 4, 60), D(7, .46, 5, 80), D(8, .44, 6, 95), D(8, .43, 7, 110),
      D(9, .45, 6, 100), D(9, .41, 8, 120), D(9, .38, 6, 90), D(10, .36, 7, 105), D(11, .33, 9, 130), D(12, .3, 8, 140),
      D(14, .27, 9, 150), D(16, .24, 10, 120), D(20, .21, 11, 160), D(26, .19, 12, 170), D(31, .17, 12, 180), D(40, .16, 14, 200),
      D(48, .2, 12, 175, false),
    ],
    nowDrop: { depth: 0.45, seatsLeft: 6, daysOut: 100 },
    seatsLeft: 6, seatsSource: "seat map",
    lastCheckedMin: 12,
    status: "drop", usual: 4840,
    window: { status: "estimate", hours: 6, atLeast: false, under: false, confidence: "low", basedOn: 6, chances: { 2: 1, 6: 0.92, 12: 0.01, 24: 0 }, text: "About 6 hours. Confidence: low. An estimate, not a guarantee.", chanceText: "Still there in 2 hours: more than 9 in 10. In 12 hours: less than 1 in 10." },
    simpleWindow: { status: "estimate", hours: 9.5, confidence: "medium", basedOn: 18, text: "About 10 hours. Confidence: medium. An estimate, not a guarantee." },
    source: "sample",
  },
  {
    id: "den-nrt",
    kind: "route", cabin: "business",
    from: "DEN", fromCity: "Denver", to: "NRT", toCity: "Tokyo",
    when: "Any dates, April to June", trip: "Round trip",
    price: 6050, target: null,
    history: history({ base: 6200, days: 30, seed: 3 }),
    pastDrops: [D(12, .22, null, 60), D(20, .2, null, 80), D(26, .18, null, 100), D(30, .17, null, 120), D(41, .16, null, 140), D(55, .16, null, 150), D(70, .15, null, 170)],
    nowDrop: {},
    seatsLeft: null, seatsSource: null,
    lastCheckedMin: 34,
    status: "normal", usual: 6200,
    window: { status: "estimate", hours: 12, atLeast: false, under: false, confidence: "low", basedOn: 7, chances: { 2: 1, 6: 1, 12: 0.86, 24: 0.71 }, text: "About 12 hours. Confidence: low. An estimate, not a guarantee.", chanceText: "Still there in 2 hours: more than 9 in 10. In 12 hours: 9 in 10." },
    simpleWindow: { status: "estimate", hours: 30, confidence: "low", basedOn: 7, text: "About 30 hours. Confidence: low. An estimate, not a guarantee." },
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
    pastDrops: [D(6, .2, 3, 90), D(14, .17, 5, 110), D(22, .16, 6, 130)],
    nowDrop: { seatsLeft: 4, daysOut: 69 },
    seatsLeft: 4, seatsSource: "seat map",
    lastCheckedMin: 5,
    status: "target", usual: null,
    window: { status: "not-enough-history", hours: null, atLeast: null, under: null, confidence: null, basedOn: 3, chances: null, text: "Not enough history yet", chanceText: "" },
    simpleWindow: { status: "not-enough-history", hours: null, confidence: null, basedOn: 3, text: "Not enough history yet" },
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
    pastDrops: [],
    nowDrop: {},
    seatsLeft: null, seatsSource: null,
    lastCheckedMin: 48,
    status: "not-enough-history", usual: null,
    window: { status: "not-enough-history", hours: null, atLeast: null, under: null, confidence: null, basedOn: 0, chances: null, text: "Not enough history yet", chanceText: "" },
    simpleWindow: { status: "not-enough-history", hours: null, confidence: null, basedOn: 0, text: "Not enough history yet" },
    source: "sample",
  },
];
// The simple method's input: hours of the drops that have ended.
for (const w of WATCHES) w.pastDropHours = finished(w.pastDrops);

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
