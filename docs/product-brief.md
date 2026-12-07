# Product brief (7 Dec 2026)

## The idea
Watch business-class fares. When one drops, tell subscribers at once and estimate how long they have to buy.

## Who it is for
People who pay for business class with their own money or their company's and fly the same long-haul routes more than once a year.

## What makes it different
Other services send the deal. Cabin Window also says how long it is likely to last, with a confidence level. That estimate must be honest or the product loses trust.

## Competition (prices checked 7 Dec 2026)
- Going Elite: $199 a year; the tier that includes business and first class deals.
- Thrifty Traveler Premium: $129.99 a year; economy, business and first class deals with text alerts.
- Premium-Flights.com: business-class deal alerts by route and maximum price.
- FareDrop: a flight-deal app with a $149 a year Pro plan.
So the market price is about $130 to $200 a year.

## Fare data: the hard part
- Amadeus closed its self-service API on 17 July 2026; only enterprise contracts remain.
- Kiwi's Tequila API is invite-only. Skyscanner is partner-only.
- Duffel is self-serve. It charges $0.005 per search beyond 1,500 searches per booking. Whether its terms allow monitoring with few or no bookings is NOT confirmed. Confirm in writing before building on it.
- Scraper services exist but break rule 1.

## Rough data cost on Duffel (estimates)
- 50 routes x 10 date pairs x 4 checks a day = 60,000 searches a month = about $290 a month.
- 200 routes x 30 date pairs x 6 checks a day = 1,080,000 searches a month = about $5,400 a month.
At $150 a year per subscriber, the small scale needs about 25 subscribers to cover data alone.

## The buying window
It can only be estimated from how long past drops on the same route lasted. That needs months of collected price history. Until a route has enough history, the app shows "not enough history yet".

## Plan
1. Waitlist site on cabinwindow.com to test demand. No data bill yet.
2. Confirm a data source and its terms.
3. A watcher for 5 routes from Denver, storing every price it sees. Alerts go to the owner only.
4. First paying subscribers on those routes.
5. The buying-window estimate, once there is history.
