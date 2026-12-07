# The CabinWindow drop model (proposal, 7 Dec 2026)

Status: **proposal, waiting for the owner's yes.** Nothing here is built yet. The approved rules
(15% below the 14-day usual price, a minimum dollar drop, 20 checks over 7 days) stay as the
floor: this model sits on top of them and never makes an alert less honest.

## What others do (research, 7 Dec 2026)
- **Google Flights** labels a price low, typical or high against past averages, and alerts when it "drops significantly". It doesn't say what counts as significant.
- **Kayak** forecasts whether prices go up or down over the next 7 days, with a confidence level.
- **Skyscanner** flags fares that fell 20% or more in 7 days.
- **Going and Thrifty Traveler** use human curation with unpublished rules.
- **Hopper** claims "95%" accuracy for its predictions. That claim is unverified, criticised, and part of a wider FTC case over its fees ($35M settlement, July 2026).

**Nobody tells you how long a lower price will last, or why it dropped.** That is the gap.

## Our model: three answers in every alert
1. **Is this a real drop?** Today's rules (above), plus a check that the price is real and bookable: the same fare seen on two checks in a row, from a licensed source.
2. **How long will it last? (the window to buy)**
   - Each past drop on a route has a start and an end.
   - From those, we estimate the chance the price is still there after 2, 6, 12 and 24 hours, and say "about 10 hours" with a confidence level. (In statistics this is called survival analysis.)
   - We sharpen it with facts we can see:
     - how deep the drop is
     - how many seats are left at that price (from the airline's seat map)
     - how many days until departure
     - the day of the week
     - whether rival airlines on the route have matched the price
   - Each fact is used only once enough history shows it matters. Until then it is ignored.
3. **Why did it drop?** One plain sentence built from those same facts, for example: "A cheaper fare type opened on Lufthansa, and 2 rivals haven't matched yet." No guessing: if we can't see a reason, we say so.

## Where AI is used, and where it isn't
| Job | Who does it | Why |
|---|---|---|
| Deciding a drop, the window, any number | **Our rules and statistics**, tested | Numbers must be explainable and checkable. This is the lesson from Hopper. |
| Writing the "why" sentence and the alert in plain words | **AI (Claude)**, from the facts our code gives it | Clear writing at scale. A test rejects any AI sentence that contains a number not in the facts. |
| Setting up a watch from one sentence | **AI** (built, switched off) | Saves time. The person checks it before it is saved. |
| Spotting odd data before an alert goes out (e.g. a $90 business fare) | **Rules flag it; AI writes the owner a short note** | Protects trust; one bad alert costs more than a missed one. |
| Learning from "Was this useful?" taps | **Statistics**, per route and cabin | Fewer, better alerts over time. |

## What makes it hard to copy
- Every subscriber's watch adds price history for everyone (searches are shared). More routes watched means better windows.
- We record how long each drop actually lasted. Competitors that only send deals don't collect this.
- Every alert says how sure we are. Most competitors show no confidence at all.

## How we'll know it works (before saying so in public)
- For every alert, record the window we predicted and how long the price really lasted.
- Publish our own hit rate only after enough alerts (for example 200 per cabin) and only the real number. No accuracy claim before that.
- Watch the "Was this useful?" rate and pauses.

## Costs
- **The model itself:** no extra fare-data cost. It uses checks we already make, plus seat-map calls where Duffel charges for them (to be confirmed).
- **AI writing:** one short Claude call per alert, about $0.0004–$0.016 depending on the model the owner picks (per the earlier price table). Needs the owner's yes, like the trip helper.

## Order of work (each step: tests first, sample data first)
1. Record drop start and end times, and the facts at the time of each drop (sample data).
2. A survival-based window with a confidence level, replacing today's simple median when there is enough history.
3. The "why" sentence: facts from code, wording from AI, with a test that no number appears that isn't in the facts.
4. A data-check step before alerts, plus the owner's daily note.
5. Report predicted vs actual windows on the private admin page.
