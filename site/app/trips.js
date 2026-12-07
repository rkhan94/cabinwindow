// Trips: flights a subscriber is booked on. Three things, each honest about its data:
//  - flight tracer: how far along the flight is (position comes from the flight-data provider)
//  - airport security lines: shown only when the wait time is recent
//  - upgrade watch: the cash price of the cabin above on the same flight, before boarding.
//    The airline's own upgrade offer at check-in may be cheaper; only the passenger can see it.
import { CABINS } from "./cabins.js";

const MIN = 60e3, HOUR = 60 * MIN;

/** Share of the flight flown (0 to 1) and minutes until landing. */
export function flightProgress({ departed, arrives, now }) {
  const share = Math.min(1, Math.max(0, (now - departed) / (arrives - departed)));
  return { share, minutesLeft: Math.max(0, Math.round((arrives - now) / MIN)) };
}

/** A wait time older than this is not shown: an old number is worse than none. */
export const STALE_AFTER_MIN = 60;

export function securityWait(line) {
  if (!line || typeof line.minutes !== "number") return { status: "none", text: "No wait-time data for this airport" };
  if (line.updatedMin > STALE_AFTER_MIN) return { status: "stale", text: "No recent wait time" };
  return { status: "ok", text: line.minutes < 5 ? "Under 5 min" : `About ${Math.round(line.minutes)} min` };
}

export function nextCabin(cabin) {
  const i = CABINS.findIndex((c) => c.id === cabin);
  if (i === -1) throw new RangeError(`Unknown cabin: ${cabin}`);
  return CABINS[i + 1]?.id ?? null;
}

// When we check the cabin above, before boarding (approved by the owner, 7 Dec 2026):
export const UPGRADE = { startDays: 7, checkInHours: 24, stopHours: 2 };

/** "not-yet" (more than 7 days out), "daily", "check-in" (last 24 h, checks every few hours), "closed" (under 2 h). */
export function upgradePhase({ departs, now }) {
  const h = (departs - now) / HOUR;
  if (h > UPGRADE.startDays * 24) return "not-yet";
  if (h > UPGRADE.checkInHours) return "daily";
  if (h > UPGRADE.stopHours) return "check-in";
  return "closed";
}

export function upgradeGap({ paid, upperPrice }) {
  for (const v of [paid, upperPrice]) if (typeof v !== "number" || !(v > 0)) throw new TypeError(`Not a valid price: ${v}`);
  return Math.round(upperPrice - paid);
}
