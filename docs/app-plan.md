# Cabin Window: plan for the full app (price alerts + flight tracking)

## Context
Today the project is a waitlist only: `site/index.html`, `functions/api/waitlist.js`, `functions/admin.js`, a D1 table in `migrations/0001_waitlist.sql`, 28 passing tests in `test/` (node:test + Wrangler's local D1 via `test/helpers.js`). Deploy of the waitlist is still waiting for the owner's yes.

The owner wants the real product planned: alerts when the business-class price drops on a **leg**, plus **flight tracking**. His answers:
- A subscriber can watch a **route** (DEN to LHR, a date range) **or one exact flight** (UA 900 on 14 May).
- Flight tracking means all three: **the price of one exact flight**, **business seats left** on it, and **live status** (delays, gate, cancellations).
- Plan the **whole app**, then build in stages, each waiting for his yes and any spending approval.

Rules from CLAUDE.md shape everything: licensed data only (no scraping), buying window always an estimate with confidence or "not enough history yet", sample data labelled, no spend without a yes and a monthly cost, alerts to the owner's own addresses only until he approves the wording.

## How it works (plain words)
1. **Watches.** A subscriber says what to watch: a route or one flight, dates, one-way or round trip (flight watches are one-way legs), and optionally a target price.
2. **Searches are shared.** Many subscribers watching the same route and dates share one search. This is the main cost saver, because data is paid per search.
3. **The watcher** runs on a timer (a few times a day), asks the fare provider for business-class prices, and stores every price it sees with the time.
4. **The drop check** compares each new price with that route's or flight's recent usual price.
5. **Alerts** go out by email with the new price, the old price, seats left if known, and the buying window (or "not enough history yet").
6. **The status tracker** follows flights a subscriber has marked "I'm on this flight" and sends an alert on a delay, gate change or cancellation.

## Software shape
Stays on the Cloudflare free stack already chosen; each paid piece is flagged.

| Piece | What it is | Where |
|---|---|---|
| Website + subscriber pages | Static pages, phone-first, current look | `site/` (Cloudflare Pages) |
| API | Sign-in, watches, alert settings, admin | `functions/api/*` (Pages Functions) |
| Database | All stored data | Cloudflare D1, files in `migrations/` |
| Fare watcher | Timed job that runs the shared searches | `workers/watcher/` (a Cloudflare Worker with a Cron Trigger, meaning it runs on a schedule) |
| Status tracker | Timed job for live flight status | `workers/status/` |
| Shared logic | Drop rule, buying window, provider adapters, email text | `src/lib/` (imported by Functions, Workers and tests) |

**Provider adapters.** Every outside data source sits behind one small interface (`searchFares`, `getSeatsLeft`, `getFlightStatus`), so Duffel or any status provider can be swapped without touching the rest. A **sample provider** returns made-up fares marked `source = "sample"`, and every screen and email shows "Sample data" for those. It's used for local work and tests, so no money is spent until stage 3.

**Free-plan limits to watch:** a free Worker run can make about 50 outside requests. That's enough for the 5-route owner stage. Larger scale needs Workers Paid ($5/month), which needs a yes first.

## Data stored (new tables, one migration each)
- `users`: email, created time, plan status. Sign-in is a one-time email link, so no passwords are stored.
- `watches`: user, kind (`route` | `flight`), origin, destination, dates, trip type, carrier + flight number (flight watches only), target price, track_status yes/no.
- `searches`: the shared search key (origin, destination, date, cabin, trip type), last run, next run, active watcher count.
- `price_observations`: search key, seen at, lowest business price, currency, flight numbers, departure time, seats left (blank if unknown), source (`duffel` | `sample`).
- `drop_events`: route or flight key, start time, end time (blank while still low), low price, usual price. These are what the buying window is estimated from.
- `alerts`: who, which watch, which event, channel, sent at, delivery result. Used to prevent repeat alerts.
- `flight_status`: flight key (carrier + number + date), status, scheduled and estimated times, gate, updated at, source.
- `usage`: searches and status calls per day, checked against a budget cap.

The privacy line and a privacy page must be updated to match this list before any subscriber signs up (rule 3 and the waitlist promise).

## The rules (numbers approved by the owner, 7 Dec 2026)
- **Drop:** the new price is at least 15% below the median of that key's last 14 days, the drop is at least $150, and there are at least 20 observations over 7 or more days. Without enough observations, only a subscriber's own target price can trigger an alert.
- **Cabins (added 7 Dec 2026):** a watch follows one cabin: economy, premium economy, business or first. The 15% rule is the same for all; the minimum dollar drop depends on the cabin. Business $150 is approved. **Proposed, waiting for the owner's yes:** economy $50, premium economy $100, first $250 (in `site/app/cabins.js`). Price history and the buying window are kept per cabin, never mixed.
- **No repeat alerts:** a second alert for the same drop only if the price falls another 5% or more. A drop ends when the price returns above 95% of the usual price.
- **Buying window:** the median length of past drop events on the same route. Confidence is based on how many past drops there are: under 5 shows "not enough history yet"; 5–14 is low; 15–29 is medium; 30+ is high. Always shown with "an estimate, not a guarantee". For flight watches it falls back to route history and says so.
- **Seats left:** shown only when the airline's seat map supplies it, as "N business seats left (from the airline's seat map)". Otherwise it isn't shown at all, never guessed.
- **Budget cap:** the watcher stops for the day at the owner's approved search count, and the owner gets one email saying so.

## Best-in-class experience (the bar for every stage)
Competitors (Going, Thrifty Traveler, Premium-Flights, FareDrop) send a deal and stop there. Cabin Window should win on three things: fewer, better alerts; set-up in seconds; and honesty about what we know.

**Set-up in under 30 seconds, on a phone**
- One screen to add a watch. Type a city or airport ("Denver", "London"), pick dates loosely ("any time in May", "a weekend in March") or exact. Or type a flight ("UA 900 14 May") and the route fills itself in.
- The first watch starts from the home airport given on the waitlist, so it's one tap.
- Sign-in by email link: no password, no app to install. "Add to home screen" comes later so it feels like an app.

**The alert is the product**
- The subject line tells the whole story: "DEN→LHR business $2,640 (was $4,870) · about 9 h left, medium confidence".
- Inside the email: price, usual price, seats left if known, buying window with "an estimate, not a guarantee", "why you got this" in one line, and one gold button: **See this fare**. It opens the airline's own page for that flight.
- Every alert has one-tap **Pause this watch** and **Fewer alerts like this**. Subscribers can choose "only big drops", quiet hours, and instant or a daily summary.
- Target: few false alarms. Each alert asks "Was this useful?" with one tap, and the drop rule is tuned from those answers.

**Watch and flight screens**
- Each watch shows a simple price line over time with the usual-price band, "last checked 12 min ago", and where the data comes from. Sample data is always labelled.
- A flight card shows status as a timeline (scheduled → boarding → departed → landed), with gate, delay and seats left. Changes are highlighted in green or gold.
- Empty, loading, error and "no business seats on this date" states are all designed, each with a clear next step.

**Built for everyone**
- WCAG 2.2 AA: contrast in the navy theme, 44px tap targets, full keyboard use, screen-reader labels, honours reduced motion.
- Fast: each page under 1 second on a phone, small pages with no heavy frameworks, and key forms still work without JavaScript.
- Plain words throughout (CLAUDE.md "one main action per screen; buttons name the thing they do").

**Checking we're the best, not assuming it**
- Before stage 5 is finished: compare the add-watch flow and alert email against 3–4 competitors and note what each does better.
- Watch 5 target users (business-class flyers) try it, at stages 5 and 6. Measures: time to first watch, whether they understand the buying window, alert open → tap rate, "useful" rate, and pauses or unsubscribes.

## Stages (each waits for a yes; each starts with failing tests)
| # | Stage | Spends money? |
|---|---|---|
| 0 | Deploy the waitlist to a test address (already planned) | No |
| 1 | **Data sources.** Duffel terms and pricing for monitoring with few bookings, and whether its seat maps give seat counts. Shortlist 2–3 flight-status providers (for example FlightAware AeroAPI, Cirium, OAG, AviationStack) with terms and monthly cost. Draft the emails; the owner sends them. No accounts are opened. | No |
| 2 | **Engine on sample data.** Tables, sample provider, shared searches, watcher on a timer locally, drop rule, no-repeat rule, budget cap, alert email text (shown, not sent), admin page for prices. | No |
| 3 | **Real fares, owner only.** Duffel adapter, 5 Denver routes plus a few exact flights, emails to the owner's own verified address through Cloudflare's free email sending. | Yes: Duffel searches. Rough figure: 5 routes × 10 dates × 4 checks/day ≈ 6,000/month ≈ $30/month if every search is billed. Confirmed in stage 1. |
| 4 | **Flight tracking, owner only.** Exact-flight price watches, seats left from seat maps, live status via the chosen provider, delay/gate/cancel alerts to the owner. | Yes: status provider plus any seat-map charges, costed in stage 1. |
| 5 | **Subscriber accounts.** Email-link sign-in, "add a watch" (route or flight) on a phone, a list of watches, alert settings, privacy page. Alerts still only to owner and test addresses until he approves the exact wording. | Maybe: an email provider for sign-in links (free tiers exist); a yes first. |
| 6 | **First paying subscribers.** Price and plan decision, payments (Stripe), approved alert wording goes live. | Yes: payment fees and email volume. |
| 7 | **Buying window on screen**, once routes have enough drop history. | No |
| Later | Text and phone alerts, phone apps, booking. Each has its own yes. | Yes |

## Decisions still open (not assumed)
Fare provider and its terms; flight-status provider; whether Workers Paid is needed; email provider for subscribers; booking. (Prices decided 7 Dec 2026: Free; Plus $6/mo or $48/yr; Pro $12/mo or $96/yr. Not on sale until a company and payments exist.)

## Verification for every stage
- `npm test` with tests written to fail first. The sample provider and local D1 (via the existing `freshDb()` in `test/helpers.js`) cover the drop rule, no repeat alerts, buying-window confidence bands, budget cap, "Sample data" labels, shared searches, and the private pages.
- Run locally with `npm run dev` plus `wrangler dev --test-scheduled` to trigger the watcher by hand, then check the admin page and the email preview.
- Phone-width check of each new screen with browser text snapshots. An accessibility check (keyboard, contrast, screen-reader labels) and a page-speed check before each stage is called done.
- From stage 5: time a new user adding their first watch (target under 30 seconds), and test every empty, error and "no data" state.
- Stage 3 onward: one day of owner-only alerts before any widening.
