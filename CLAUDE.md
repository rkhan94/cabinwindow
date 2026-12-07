# Cabin Window: brief for Claude Code

## What this is
A subscription service that watches business-class fares on chosen routes. When a price drops, subscribers get an alert by email, text or phone, with the new price, the old price, and an estimate of how long the lower price is likely to last (the "buying window").

Read `docs/product-brief.md` before planning anything. Work through `docs/first-tasks.md` in order.

## The owner
The owner is a founder, not an engineer. Write to him in plain words. Say what changed, what he can open or tap, and what is still open. No jargon without a one-line explanation.

## Rules that do not bend
1. **No scraping.** Fare data comes only from a provider whose terms allow this use. Never copy prices from airline sites, Google Flights or any site that forbids it. If a data source's terms are unclear, stop and ask.
2. **The buying window is an estimate.** Always show it with a confidence level and the words "an estimate, not a guarantee". Never show a window when there is too little price history to support one; show "not enough history yet".
3. **No invented numbers.** Sample data is labelled "Sample data" on screen. Nothing made up is ever presented as a real fare, saving or subscriber count.
4. **Ask before spending.** Any paid account, paid API call volume, domain, text-message service or app-store fee needs the owner's yes first, with the monthly cost stated.
5. **Secrets stay out of git.** Keys go in `.env` or the host's secret store. Never print a key.
6. **Messages to real people need a yes.** No email, text or phone alert goes to anyone but the owner's own test addresses until he approves the exact words.
7. **Small pushes.** One piece at a time, each with a test that fails first. Run the tests locally before any cloud run.
8. **Stop and ask** before anything that cannot be undone, and whenever these rules conflict with a request.

## Decisions still open (do not assume)
- The fare-data provider. Duffel is the leading candidate; its terms for monitoring without bookings have not been confirmed.
- The hosting stack. A simple default is a static site plus small serverless functions and a small database. Propose one option with its monthly cost and wait for a yes.
- Subscription price and plans.
- Whether subscribers can book through the service (this changes costs and legal duties).

## Look and feel
Dark navy ground (#0E1420), cards #18202F, text #F2F4F8, muted text #A9B4C6, gold accent #E8B34B for the main action, green #4ADE80 for a price drop. Headings in Space Grotesk, body in Inter. Phone first. One main action per screen. Buttons name the thing they do.
