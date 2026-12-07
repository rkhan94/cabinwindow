// Airlines people can choose or avoid on a watch. Hand-made list of airlines that sell
// business class; alliance as of late 2026. Where membership is changing or unclear we
// leave alliance as null rather than guess. Codes are IATA airline codes.

export const ALLIANCES = ["Star Alliance", "oneworld", "SkyTeam"];

const S = "Star Alliance", O = "oneworld", T = "SkyTeam";
export const AIRLINES = [
  // Star Alliance
  { code: "UA", name: "United Airlines", alliance: S }, { code: "AC", name: "Air Canada", alliance: S },
  { code: "LH", name: "Lufthansa", alliance: S }, { code: "LX", name: "SWISS", alliance: S },
  { code: "OS", name: "Austrian Airlines", alliance: S }, { code: "SN", name: "Brussels Airlines", alliance: S },
  { code: "NH", name: "ANA", alliance: S }, { code: "SQ", name: "Singapore Airlines", alliance: S },
  { code: "TG", name: "Thai Airways", alliance: S }, { code: "NZ", name: "Air New Zealand", alliance: S },
  { code: "OZ", name: "Asiana Airlines", alliance: S }, { code: "TK", name: "Turkish Airlines", alliance: S },
  { code: "ET", name: "Ethiopian Airlines", alliance: S }, { code: "MS", name: "EgyptAir", alliance: S },
  { code: "TP", name: "TAP Air Portugal", alliance: S }, { code: "LO", name: "LOT Polish Airlines", alliance: S },
  { code: "BR", name: "EVA Air", alliance: S }, { code: "CA", name: "Air China", alliance: S },
  { code: "AI", name: "Air India", alliance: S }, { code: "CM", name: "Copa Airlines", alliance: S },
  { code: "AV", name: "Avianca", alliance: S }, { code: "SA", name: "South African Airways", alliance: S },
  // oneworld
  { code: "AA", name: "American Airlines", alliance: O }, { code: "BA", name: "British Airways", alliance: O },
  { code: "IB", name: "Iberia", alliance: O }, { code: "AY", name: "Finnair", alliance: O },
  { code: "QF", name: "Qantas", alliance: O }, { code: "CX", name: "Cathay Pacific", alliance: O },
  { code: "JL", name: "Japan Airlines", alliance: O }, { code: "QR", name: "Qatar Airways", alliance: O },
  { code: "MH", name: "Malaysia Airlines", alliance: O }, { code: "RJ", name: "Royal Jordanian", alliance: O },
  { code: "UL", name: "SriLankan Airlines", alliance: O }, { code: "AS", name: "Alaska Airlines", alliance: O },
  { code: "AT", name: "Royal Air Maroc", alliance: O },
  // SkyTeam
  { code: "DL", name: "Delta Air Lines", alliance: T }, { code: "AF", name: "Air France", alliance: T },
  { code: "KL", name: "KLM", alliance: T }, { code: "KE", name: "Korean Air", alliance: T },
  { code: "AM", name: "Aeroméxico", alliance: T }, { code: "CI", name: "China Airlines", alliance: T },
  { code: "MU", name: "China Eastern", alliance: T }, { code: "SV", name: "Saudia", alliance: T },
  { code: "VS", name: "Virgin Atlantic", alliance: T }, { code: "KQ", name: "Kenya Airways", alliance: T },
  { code: "ME", name: "Middle East Airlines", alliance: T }, { code: "GA", name: "Garuda Indonesia", alliance: T },
  { code: "VN", name: "Vietnam Airlines", alliance: T }, { code: "AR", name: "Aerolíneas Argentinas", alliance: T },
  { code: "SK", name: "SAS", alliance: T }, { code: "UX", name: "Air Europa", alliance: T },
  // Not in an alliance, or membership changing
  { code: "EK", name: "Emirates", alliance: null }, { code: "EY", name: "Etihad Airways", alliance: null },
  { code: "PK", name: "PIA Pakistan International", alliance: null }, { code: "GF", name: "Gulf Air", alliance: null },
  { code: "WY", name: "Oman Air", alliance: null }, { code: "LY", name: "El Al", alliance: null },
  { code: "AZ", name: "ITA Airways", alliance: null }, { code: "B6", name: "JetBlue (Mint)", alliance: null },
  { code: "VA", name: "Virgin Australia", alliance: null }, { code: "HA", name: "Hawaiian Airlines", alliance: null },
  { code: "EI", name: "Aer Lingus", alliance: null }, { code: "LA", name: "LATAM Airlines", alliance: null },
  { code: "FJ", name: "Fiji Airways", alliance: null }, { code: "6E", name: "IndiGo", alliance: null },
];

const byCode = new Map(AIRLINES.map((a) => [a.code, a]));
export const airlineName = (code) => byCode.get(code)?.name ?? code;
export const allianceMembers = (alliance) => AIRLINES.filter((a) => a.alliance === alliance).map((a) => a.code);

/** Search airlines by name or code, for the picker. */
export function searchAirlines(text, limit = 8) {
  const q = String(text ?? "").trim().toLowerCase();
  if (!q) return [];
  const score = (a) => {
    const name = a.name.toLowerCase();
    if (a.code.toLowerCase() === q) return 0;
    if (name.startsWith(q)) return 1;
    if (name.split(/[\s(]+/).some((w) => w.startsWith(q))) return 2;
    return name.includes(q) ? 3 : null;
  };
  return AIRLINES.map((a) => [score(a), a]).filter(([s]) => s !== null).sort((x, y) => x[0] - y[0]).slice(0, limit).map(([, a]) => a);
}

/**
 * Does a fare fit the subscriber's airline choice?
 * @param {{mode:"any"|"only"|"avoid", codes:string[]}|undefined} pref
 * @param {string[]} carriers airline codes of every flight on the trip
 */
export function matchesAirlines(pref, carriers) {
  if (!pref || pref.mode === "any" || !pref.codes?.length) return true;
  const set = new Set(pref.codes);
  return pref.mode === "only" ? carriers.every((c) => set.has(c)) : !carriers.some((c) => set.has(c));
}

/** The choice in plain words, e.g. "Star Alliance airlines only" or "Avoiding Emirates". */
export function describeAirlines(pref) {
  if (!pref || pref.mode === "any" || !pref.codes?.length) return "Any airline";
  const chosen = new Set(pref.codes);
  const alliance = ALLIANCES.find((al) => {
    const m = allianceMembers(al);
    return m.length === chosen.size && m.every((c) => chosen.has(c));
  });
  if (alliance) return pref.mode === "only" ? `${alliance} airlines only` : `Avoiding ${alliance} airlines`;
  const names = pref.codes.map(airlineName);
  const list = names.length <= 2 ? names.join(" and ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  if (pref.mode === "avoid") return `Avoiding ${list}`;
  return names.length === 1 ? `${list} only` : `Only ${list}`;
}
