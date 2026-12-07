# First tasks

## First prompt to paste into Claude Code

Read CLAUDE.md and docs/product-brief.md. Then do task 1 below and nothing else. Before writing code, tell me in plain words: what you will build, where it will be hosted, what it costs a month, and what I will be able to open when it is done. Wait for my yes.

## Task 1: the waitlist site
- `site/index.html` exists. The form posts to `/api/waitlist`, which does not exist yet.
- Build the smallest thing that saves an email address and home airport, and shows "You're on the list".
- Reject bad addresses. Do not send any email yet.
- Add a privacy line that matches what is actually stored.
- Propose the host and its monthly cost; wait for a yes; then deploy to a test address, not cabinwindow.com.
- Done when: the owner can open the test address on his phone, join, and see his own entry in a list only he can open.

## Task 2: point cabinwindow.com at it
- Give the owner step-by-step DNS instructions for his registrar. He makes the change himself.

## Task 3: the data source
- Read Duffel's terms and pricing. Draft a short email to Duffel asking whether fare monitoring with few bookings is allowed, and what it costs. The owner sends it.
- Do not create a paid account.

## Task 4: the watcher (only after task 3 has a written yes)
- 5 routes from Denver, business class, a small set of dates, a few checks a day.
- Store every price seen, with the time.
- A drop is a price well below that route's recent usual price; propose the exact rule.
- Alerts go to the owner's own email only.

## Not yet
Phone apps, text messages, payments, booking, and the buying-window estimate. Each comes later, with its own yes.
