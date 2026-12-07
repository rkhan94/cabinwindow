// The drop rule: is a new price a real drop, compared with the usual price for that
// route or flight in the same cabin. Changing a number needs the owner's yes
// (docs/app-plan.md, "The rules"). Approved by the owner on 7 Dec 2026.

export const RULES = {
  lookbackDays: 14,      // "usual price" = median of the last 14 days
  minObservations: 20,   // need at least this many prices...
  minDays: 7,            // ...seen on at least this many different days
  minDropShare: 0.15,    // at least 15% below usual
  // and at least a set dollar amount below usual, which depends on the cabin
  // (business $150, approved; the others are in site/app/cabins.js)
  realertShare: 0.05,    // alert again only after a further 5% fall
  endShare: 0.95,        // a drop ends when the price is back above 95% of usual
};

import { findCabin } from "../../site/app/cabins.js";

const DAY = 24 * 3600e3;

function checkPrice(price) {
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
    throw new TypeError(`Not a valid price: ${price}`);
  }
}

export function median(values) {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * @param {{price:number, history:{price:number, seenAt:string}[], now?:number, target?:number, cabin?:string}} input
 * @returns {{status:"drop"|"target"|"normal"|"not-enough-history", usual:number|null}}
 */
export function assessPrice({ price, history = [], now = Date.now(), target, cabin }) {
  checkPrice(price);
  const minDropAmount = findCabin(cabin).minDrop;

  const recent = history.filter((o) => {
    const t = Date.parse(o.seenAt);
    return Number.isFinite(t) && t <= now && t > now - RULES.lookbackDays * DAY
      && typeof o.price === "number" && Number.isFinite(o.price) && o.price > 0;
  });
  const days = new Set(recent.map((o) => o.seenAt.slice(0, 10)));
  const enough = recent.length >= RULES.minObservations && days.size >= RULES.minDays;
  const usual = enough ? median(recent.map((o) => o.price)) : null;

  if (enough && usual - price >= minDropAmount && price <= usual * (1 - RULES.minDropShare)) {
    return { status: "drop", usual };
  }
  if (typeof target === "number" && Number.isFinite(target) && price <= target) {
    return { status: "target", usual };
  }
  return { status: enough ? "normal" : "not-enough-history", usual };
}

/** Alert again during the same drop only if the price fell a further 5% or more. */
export function shouldRealert({ lastAlertedPrice, price }) {
  checkPrice(price);
  checkPrice(lastAlertedPrice);
  return price <= lastAlertedPrice * (1 - RULES.realertShare);
}

/** A drop is over once the price is back above 95% of the usual price. */
export function dropEnded({ price, usual }) {
  checkPrice(price);
  checkPrice(usual);
  return price > usual * RULES.endShare;
}
