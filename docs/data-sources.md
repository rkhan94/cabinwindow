# Data sources: stage 1 findings (7 Dec 2026)

Note: Cabin Window is an idea, not yet a company. The emails say so.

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

## Email A: to Duffel (sent 7 Dec 2026 to help@duffel.com; if no reply by 14 Dec, resend via duffel.com/contact-us)
Subject: Can we use Duffel to monitor business-class fares?

Hello,

I'm planning a small subscription service that would watch business-class fares on chosen routes and on specific flights, and alert subscribers when a price drops. It would store the prices it sees and show them to subscribers. It's at the idea stage: no company or customers yet. Before building on Duffel, I want to check it fits your terms. I don't expect many bookings at first; if I add booking later, it would be a small share of searches.

1. Is monitoring fares with few or no bookings allowed under your terms and acceptable use policy? Clause 2.5(d) of your services agreement mentions metasearch, so I want to be sure this would be on the right side of it.
2. Could I store prices and show them to paying subscribers?
3. What would it cost at about 6,000 searches a month, and at about 1 million a month? Are there caps or special terms at either level?
4. Can I search a specific carrier and flight number, or only a route and date?
5. Can seat maps tell us how many business seats are left on a flight? Are seat map calls billed?

Thank you,
[Your name]
Cabin Window (in planning)

## Email B: to FlightAware (owner sends)
Subject: Commercial use and price for flight status in a subscriber app

Hello,

I'm planning a small subscription service for business-class travellers that would show live flight status (delays, gate, cancellation) to paying subscribers for the flights they are on. It's at the idea stage: no company or customers yet. If it launches, I'd expect roughly 50 to 500 status lookups a day at first, and more later.

1. Would AeroAPI Standard allow me to show status data to paying subscribers in an app and to send them alerts by email, text or phone?
2. Are there any limits on storing or showing the data?
3. What would I pay at that volume, including push alerts, beyond the $100 monthly minimum?
4. What would change if it grew to many thousands of lookups a day?

Thank you,
[Your name]
Cabin Window (in planning)
