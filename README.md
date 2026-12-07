# Cabin Window

Business-class fare alerts with a buying window: when a fare drops on a route you watch, you get an alert and an honest estimate of how long the price is likely to last.

Domain: cabinwindow.com

## What is in this folder

- `CLAUDE.md`: the standing brief and rules Claude Code reads at the start of every session.
- `docs/product-brief.md`: what the product is, who it is for, the competition and the costs.
- `docs/first-tasks.md`: the first things to build, in order, and the first prompt to paste into Claude Code.
- `site/index.html`: a one-page waitlist site in the prototype's look. The form does not save anything yet; wiring it up is task 1.

## Start

1. Open this folder in VS Code (File > Open Folder).
2. Open Claude Code in the VS Code terminal or its side panel.
3. Paste the first prompt from `docs/first-tasks.md`.

The clickable prototype of the app: https://claude.ai/artifact/YCMchAPeKYzxoaFYX7b3S9

## Run the waitlist on your Mac

1. In the VS Code terminal, in this folder: `npm install`, then `npm run dev`.
2. Open http://127.0.0.1:8788 to see the site and join.
3. Open http://127.0.0.1:8788/admin to see who joined. Your browser asks for a name and password: type anything as the name, and paste the `ADMIN_SECRET` value from the `.dev.vars` file as the password. That file stays on your Mac and is never uploaded to GitHub.
4. `npm test` runs the checks.
