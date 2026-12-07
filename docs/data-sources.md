# Data sources: stage 1 findings (7 Dec 2026)

Desk research from official pricing, terms and docs pages. Nothing signed up for, nothing paid. "Confirmed" means quoted from the provider's own page; "unclear" means ask them in writing.

## Fares: Duffel (only self-serve option found)
**Confirmed**
- $0.005 per search beyond a 1,500:1 search-to-booking ratio; zero bookings counts as one, so about 1,500 free searches a month. Orders $3.00 each. No monthly minimum. (duffel.com/pricing, duffel.com/services-agreement)
- Searches can be limited to business class (`cabin_class: business`).
- Seat maps list each seat and whether it can be selected; seats are only charged if booked.

**Unclear: the deciding questions**
- **Whether a no-booking alert service is allowed.** Services agreement clause 2.5(d) bans "metasearch purposes" unless used "to obtain structured data and enable booking functionality". A help-centre snippet says Duffel "might not be suitable for... metasearch engines or calendar search". This is the main risk to the plan.
- Whether we may store prices and show them to subscribers (clauses 3.1 and 2.5(e)).
- Searching one exact flight: no flight-number filter found; we would search the route and date and pick the flight out of the results.
- Whether seat maps give a true business "seats left" count, and whether seat-map calls are billed.

**Cost estimate:** 6,000 searches/month ≈ $22.50/month. 1M/month ≈ $5,000/month (Duffel may refuse or reprice at that volume).

## Flight status
| Provider | What we found |
|---|---|
| **FlightAware AeroAPI Standard (recommended)** | $100/month minimum. Allows "business internal use and B2C commercialization". Flight lookup $0.005, push alerts $0.02. At 50–500 lookups/day, usage stays under the minimum. |
| AviationStack | $49.99/month for 10,000 requests; free tier is non-commercial. No webhooks shown; data "delayed by as little as 30-60 seconds". |
| Cirium, OAG | Quote-only pricing; terms unclear. |

## Other fare sources
Amadeus self-service closed 17 July 2026. Kiwi Tequila (invite-only) and Skyscanner (partner-only): nothing found saying either has opened. Ignav advertises a self-serve fare API; terms and business-class coverage unverified.

## Estimated monthly cost at launch (if Duffel says yes)
About $125/month: Duffel ~$22.50 + FlightAware $100 minimum. Nothing is signed up for until the owner says yes (CLAUDE.md rule 4).

---

## Email A: to Duffel (owner sends)
Subject: Can we use Duffel to monitor business-class fares?

Hello,

We are building a small subscription service that watches business-class fares on chosen routes and on specific flights, then alerts subscribers when a price drops. We store the prices we see and show them to our subscribers. We do not plan to take many bookings at first, and if we offer booking later it would be a small share of searches.

1. Is monitoring fares with few or no bookings allowed under your terms and acceptable use policy? Clause 2.5(d) of your services agreement mentions metasearch, so we want to be sure we are on the right side of it.
2. May we store prices and show them to our paying subscribers?
3. What would it cost at about 6,000 searches a month, and at about 1 million a month? Are there caps or special terms at either level?
4. Can we search a specific carrier and flight number, or only a route and date?
5. Can seat maps tell us how many business seats are left on a flight? Are seat map calls billed?

Thank you,
[Your name]
Cabin Window

## Email B: to FlightAware (owner sends)
Subject: Commercial use and price for flight status in a subscriber app

Hello,

We run a small subscription service for business-class travellers. We would like to show live flight status (delays, gate, cancellation) to paying subscribers for the flights they are on. We expect roughly 50 to 500 status lookups a day at first, and more later.

1. Does AeroAPI Standard allow us to show status data to paying subscribers in our app and to send them alerts by email, text or phone?
2. Are there any limits on storing or showing the data?
3. What would we pay at our volume, including push alerts, beyond the $100 monthly minimum?
4. What would change if we grew to many thousands of lookups a day?

Thank you,
[Your name]
Cabin Window
