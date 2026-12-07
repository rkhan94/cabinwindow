// The cabins a watch can follow. Ids are the names fare providers such as Duffel use
// (economy, premium_economy, business, first). "Basic economy" is a fare type inside
// economy, not a separate cabin, so it is not listed here.
//
// minDrop: the smallest dollar fall that counts as a real drop in that cabin (the 15%
// rule applies too). Business $150 was approved by the owner on 7 Dec 2026. The other
// three are PROPOSED (7 Dec 2026) and wait for the owner's yes before going live.

export const CABINS = [
  { id: "economy", name: "Economy", minDrop: 50 },
  { id: "premium_economy", name: "Premium economy", minDrop: 100 },
  { id: "business", name: "Business", minDrop: 150 },
  { id: "first", name: "First", minDrop: 250 },
];

export const DEFAULT_CABIN = "business";

export function findCabin(id = DEFAULT_CABIN) {
  const c = CABINS.find((x) => x.id === id);
  if (!c) throw new RangeError(`Unknown cabin: ${id}`);
  return c;
}

export const cabinName = (id) => findCabin(id).name;
