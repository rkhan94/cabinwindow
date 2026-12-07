// "Describe your trip": Claude turns one sentence into a draft watch. Claude only fills in a form;
// it never decides prices, drops or the buying window. Every value it returns is checked here
// against our own lists before the person sees it, and the person confirms before anything is saved.
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { findAirport } from "../../site/app/airports.js";
import { AIRLINES, ALLIANCES, allianceMembers } from "../../site/app/airlines.js";
import { CABINS, DEFAULT_CABIN } from "../../site/app/cabins.js";

export const MAX_TEXT = 300;
const FORM = "Fill in the form below instead.";

export const TripSchema = z.object({
  kind: z.enum(["route", "flight"]).describe("route = any flight between two places; flight = one exact flight number"),
  from: z.string().nullable().describe("Departure airport code or city, exactly as the traveller means it; null if not said"),
  to: z.string().nullable().describe("Arrival airport code or city; null if not said"),
  flight: z.string().nullable().describe("Airline code and number, e.g. LH 481, only if one exact flight is named"),
  cabin: z.enum(["economy", "premium_economy", "business", "first"]).nullable(),
  dateFrom: z.string().nullable().describe("Earliest travel date, YYYY-MM-DD"),
  dateTo: z.string().nullable().describe("Latest travel date or return date, YYYY-MM-DD"),
  tripType: z.enum(["round", "oneway"]).nullable(),
  maxPrice: z.number().nullable().describe("Most they want to pay in US dollars, only if they said a number"),
  airlineMode: z.enum(["any", "only", "avoid"]),
  airlines: z.array(z.string()).describe("Airline codes, airline names or alliance names (Star Alliance, oneworld, SkyTeam)"),
});

const system = (today) => `You turn a traveller's one-sentence description into a fare watch for CabinWindow.
Today's date is ${today}. Resolve relative dates ("late March", "next summer") to real dates on or after today.
Fill in only what the sentence says. Use null, or "any" for airlines, for anything it doesn't say. Never invent prices.`;

const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Our own checks on whatever came back. Returns the draft watch plus plain-language notes on what we dropped. */
export function checkTrip(raw, { today }) {
  const notes = [];
  const airport = (text, label) => {
    if (!text) return null;
    const a = findAirport(text);
    if (!a) { notes.push(`We couldn't find an airport for "${text}". Pick the ${label} airport below.`); return null; }
    return { code: a.code, city: a.city || a.name };
  };
  const from = raw.kind === "route" ? airport(raw.from, "from") : null;
  const to = raw.kind === "route" ? airport(raw.to, "to") : null;

  let dateFrom = isDate(raw.dateFrom) && raw.dateFrom >= today ? raw.dateFrom : null;
  let dateTo = isDate(raw.dateTo) && raw.dateTo >= today ? raw.dateTo : null;
  if (raw.dateFrom && !dateFrom) notes.push("The dates didn't look right, so we left them for you to pick.");
  if (dateFrom && dateTo && dateTo < dateFrom) dateTo = null;

  const cabin = CABINS.some((c) => c.id === raw.cabin) ? raw.cabin : DEFAULT_CABIN;
  const target = typeof raw.maxPrice === "number" && raw.maxPrice > 0 && raw.maxPrice < 100000 ? Math.round(raw.maxPrice) : null;

  const codes = [];
  for (const name of raw.airlines ?? []) {
    const al = ALLIANCES.find((x) => x.toLowerCase() === String(name).trim().toLowerCase());
    const air = AIRLINES.find((a) => a.code === String(name).trim().toUpperCase() || a.name.toLowerCase() === String(name).trim().toLowerCase());
    if (al) codes.push(...allianceMembers(al));
    else if (air) codes.push(air.code);
    else notes.push(`We didn't recognise the airline "${name}", so we left it out.`);
  }
  const unique = [...new Set(codes)];
  const mode = unique.length && ["only", "avoid"].includes(raw.airlineMode) ? raw.airlineMode : "any";

  const m = String(raw.flight ?? "").toUpperCase().replace(/\s+/g, " ").match(/^([A-Z0-9]{2})\s?(\d{1,4})$/);
  return {
    watch: {
      kind: raw.kind === "flight" && m ? "flight" : "route",
      from, to, flight: m ? `${m[1]} ${m[2]}` : null,
      cabin, dateFrom, dateTo,
      trip: raw.tripType === "oneway" ? "One way" : "Round trip",
      target, airlines: { mode, codes: mode === "any" ? [] : unique },
    },
    notes,
  };
}

/** One call to Claude. `client` is an Anthropic client (or a stand-in in tests). */
export async function describeTrip({ text, client, model, today }) {
  const sentence = typeof text === "string" ? text.trim() : "";
  if (sentence.length < 3 || sentence.length > MAX_TEXT) {
    return { ok: false, message: `Describe your trip in one sentence, up to ${MAX_TEXT} characters.` };
  }
  const response = await client.messages.parse({
    model,
    max_tokens: 4000,
    system: system(today),
    messages: [{ role: "user", content: sentence }],
    output_config: { effort: "low", format: zodOutputFormat(TripSchema) },
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) {
    return { ok: false, message: `We couldn't turn that into a watch. ${FORM}` };
  }
  return { ok: true, ...checkTrip(response.parsed_output, { today }) };
}
