// CabinWindow app prototype. Runs entirely on SAMPLE DATA from ./sample-data.js.
// Screens: #/ (your watches), #/add, #/w/<id> (one watch), #/alert/<id> (email preview).
import { WATCHES, NOW, TRIPS, AIRPORT_LINES } from "./sample-data.js";
import { flightProgress, securityWait, nextCabin, upgradePhase, upgradeGap } from "./trips.js";
import { PLANS, PLAN_STATUS, yearlySaving, COSTS, freeDelayHours } from "./plans.js";
import { CABINS, DEFAULT_CABIN, cabinName, findCabin } from "./cabins.js";
import { ALLIANCES, allianceMembers, airlineName, searchAirlines, describeAirlines } from "./airlines.js";
let airportsLoading = null, airports = null; // loaded only when needed, so the app opens fast
const loadAirports = () => (airportsLoading ??= import("./airports.js").then((m) => (airports = m)));

const view = document.getElementById("view");
const actions = document.getElementById("actions");
const toastEl = document.getElementById("toast");
const watches = WATCHES.map((w) => ({ ...w, paused: false }));
const SAMPLE_NOTE = "Sample data: these fares are made up to show how the app works.";
const NO_LIVE = "No live fare on sample data";

const money = (n) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const city = (w, end) => (end === "from" ? w.fromCity : w.toCity) || w[end];
const ago = (min) => (min < 1 ? "just now" : min < 60 ? `${min} min ago` : `${Math.round(min / 60)} h ago`);
const airlinesNote = (w) => (w.airlines && w.airlines.mode !== "any" && w.airlines.codes?.length ? ` · ${esc(describeAirlines(w.airlines))}` : "");
const cabin = (w) => cabinName(w.cabin ?? DEFAULT_CABIN);
const cabinLower = (w) => cabin(w).toLowerCase();
const title = (w) => (w.kind === "flight" ? `${w.flight} · ${w.from} → ${w.to}` : `${w.from} → ${w.to}`);

function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => toastEl.classList.remove("show"), 4000);
}

// One line that says where this price stands, in plain words.
function chip(w) {
  if (w.paused) return `<span class="chip paused">Paused</span>`;
  if (w.status === "drop") return `<span class="chip drop">Down ${Math.round((1 - w.price / w.usual) * 100)}% from usual</span>`;
  if (w.status === "target") return `<span class="chip target">Below your ${money(w.target)} target</span>`;
  if (w.status === "normal") return `<span class="chip">Near the usual price</span>`;
  if (w.price === null) return `<span class="chip">Just added</span>`;
  return `<span class="chip">Learning this ${w.kind === "flight" ? "flight" : "route"} · ${w.history.length} prices so far</span>`;
}

// ---------- Which plan is being previewed (Free shows upgrade prompts) ----------
const PLAN_KEY = "cw-preview-plan";
let currentPlan = (() => { try { return localStorage.getItem(PLAN_KEY) || "free"; } catch { return "free"; } })();
const plan = () => PLANS.find((p) => p.id === currentPlan) ?? PLANS[0];
const onFree = () => currentPlan === "free";
const onPro = () => currentPlan === "pro";
const seatsText = (w, long) => (w.seatsLeft === null ? "" : onFree() ? "Seats left: on Plus · "
  : long ? `${w.seatsLeft} ${cabinLower(w)} seats left (from the airline's seat map) · ` : `${w.seatsLeft} ${cabinLower(w)} seats left · `);

// One honest upgrade prompt: what this plan misses, worked out from real numbers.
function upgradeCard(text, cta = "See plans") {
  return `<a class="card upsell" href="#/plans"><span>${text}</span><span class="upsell-cta">${cta} →</span></a>`;
}
function freeDelayCard(w) {
  if (!onFree() || (w.status !== "drop" && w.status !== "target")) return "";
  const delay = freeDelayHours(NOW - w.lastCheckedMin * 60e3);
  const hours = delay < 1 ? "under an hour" : `about ${Math.round(delay)} hour${Math.round(delay) === 1 ? "" : "s"}`;
  const gone = w.window.status === "estimate" && delay > w.window.hours
    ? ` The estimated window is ${w.window.text.split(". ")[0].toLowerCase()}, so the lower price may be gone by then.` : "";
  return upgradeCard(`<strong>On Free, you'd hear about this in the 8 am summary, ${hours} after we spotted it.</strong>${gone} Plus tells you the moment it drops, for $6 a month.`);
}

function setActions(html) { actions.innerHTML = html ? `<div>${html}</div>` : ""; }

// ---------- Your watches ----------
function listScreen() {
  const order = { drop: 0, target: 1, normal: 2, "not-enough-history": 3 };
  const sorted = [...watches].sort((a, b) => (a.paused - b.paused) || (order[a.status] - order[b.status]));
  const deals = sorted.slice(0, plan().watches).filter((w) => !w.paused && (w.status === "drop" || w.status === "target")).length;
  view.innerHTML = `
    <div style="display:grid;gap:6px">
      <h1>Your watches</h1>
      <p class="muted">${deals ? `${deals} ${deals === 1 ? "fare is" : "fares are"} worth a look right now.` : "Nothing below the usual price right now. We'll tell you the moment that changes."}</p>
    </div>
    ${onFree() && sorted.length > plan().watches ? upgradeCard(`<strong>Free includes ${plan().watches} watch.</strong> You have ${sorted.length}. Plus watches 3 routes or exact flights, with instant alerts, for $6 a month.`) : ""}
    ${sorted.map((w, i) => i >= plan().watches ? `
      <a class="card locked" href="#/plans" aria-label="${esc(title(w))}: needs a bigger plan">
        <div class="row"><span class="route">${esc(title(w))}</span><span class="chip target">${currentPlan === "plus" ? "Pro" : "Plus"}</span></div>
        <div class="meta">${esc(cabin(w))} · ${esc(w.when)} · ${esc(w.trip)}</div>
        <div class="meta small">Your plan includes ${plan().watches} ${plan().watches === 1 ? "watch" : "watches"}. Upgrade to keep watching this one.</div>
      </a>` : `
      <a class="card${w.status === "drop" && !w.paused ? " gold" : ""}" href="#/w/${w.id}">
        <div class="row"><span class="route">${esc(title(w))}</span>${chip(w)}</div>
        <div class="row">
          <span class="price">${w.price === null ? "No price yet" : money(w.price)}${w.usual ? ` <span class="was">usually ${money(w.usual)}</span>` : ""}</span>
        </div>
        <div class="meta">${esc(cabin(w))} · ${esc(w.when)} · ${esc(w.trip)}${airlinesNote(w)}</div>
        ${w.status === "drop" && !w.paused ? `<div class="small"><span class="label">How long you have:</span> ${esc(w.window.text)}</div>` : ""}
        <div class="meta small">Checked ${ago(w.lastCheckedMin)} · ${seatsText(w)}Sample data</div>
      </a>`).join("")}
    <p class="muted small">${SAMPLE_NOTE}</p>`;
  setActions(`<a class="btn primary" href="#/add">Add a watch</a>`);
}

// ---------- One watch ----------
function chart(w) {
  const pts = [...w.history.map((o) => o.price), w.price];
  const lo = Math.min(...pts, w.usual ?? Infinity) * 0.95, hi = Math.max(...pts, w.usual ?? 0) * 1.03;
  const W = 320, H = 120, x = (i) => (i / (pts.length - 1 || 1)) * W, y = (p) => H - ((p - lo) / (hi - lo || 1)) * H;
  const line = pts.map((p, i) => `${x(i).toFixed(1)},${y(p).toFixed(1)}`).join(" ");
  const band = w.usual ? `<rect x="0" y="${y(w.usual * 1.05).toFixed(1)}" width="${W}" height="${(y(w.usual * 0.95) - y(w.usual * 1.05)).toFixed(1)}" fill="#A9B4C6" opacity=".12"/>
    <line x1="0" x2="${W}" y1="${y(w.usual).toFixed(1)}" y2="${y(w.usual).toFixed(1)}" stroke="#A9B4C6" stroke-dasharray="4 4" opacity=".6"/>` : "";
  const end = w.status === "drop" || w.status === "target" ? "#4ADE80" : "#F2F4F8";
  const days = Math.max(1, Math.round(w.history.length / 3));
  return `<svg class="chart" viewBox="0 -8 ${W} ${H + 16}" role="img" aria-label="${esc(cabin(w))} fare over the last ${days} days, now ${money(w.price)}${w.usual ? `, usually ${money(w.usual)}` : ""}">
      ${band}<polyline points="${line}" fill="none" stroke="#A9B4C6" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="${x(pts.length - 1)}" cy="${y(w.price)}" r="5" fill="${end}"/></svg>
    <div class="row meta small"><span>${days} day${days === 1 ? "" : "s"} ago</span><span>${w.usual ? "Dashed line: usual price" : ""}</span><span>Now</span></div>`;
}

function windowCard(w) {
  if (w.status !== "drop" && w.status !== "target") return "";
  if (w.window.status !== "estimate") {
    return `<section class="card" aria-label="Buying window">
      <span class="label">How long you have</span>
      <span class="big">Not enough history yet</span>
      <p class="muted small">We've seen ${w.window.basedOn} past ${w.window.basedOn === 1 ? "drop" : "drops"} on this ${w.kind === "flight" ? "route" : "route"}. We need at least 5 before we estimate how long a lower price lasts, so we won't guess.</p>
    </section>`;
  }
  const [head, ...rest] = w.window.text.split(". ");
  return `<section class="card gold" aria-label="Buying window">
    <span class="label">How long you have</span>
    <span class="big">${esc(head)}</span>
    <p class="small">${esc(w.window.chanceText)}</p>
    <p class="muted small">${esc(rest.join(". "))} We set it where at least 8 in 10 similar past drops on this route were still there (about ${w.window.basedOn} drops, counting any still running).</p>
  </section>`;
}

function trackingCard(w) {
  const t = w.tracking;
  if (!t) return "";
  return `<section class="card" aria-label="Flight status">
    <div class="row"><h2>Flight status</h2><span class="chip ${t.delayMin ? "" : "drop"}">${t.delayMin ? `Delayed ${t.delayMin} min` : "On time"}</span></div>
    <ol class="steps">${t.steps.map((s, i) => `<li class="${i < t.current ? "done" : i === t.current ? "now" : ""}"${i === t.current ? ' aria-current="step"' : ""}>${esc(s)}</li>`).join("")}</ol>
    <div class="facts">
      <div class="fact"><span class="meta small">Departs</span><b>${esc(t.departs)}</b></div>
      <div class="fact"><span class="meta small">Arrives</span><b>${esc(t.arrives)}</b></div>
      <div class="fact"><span class="meta small">Gate</span><b>${esc(t.gate)}</b></div>
    </div>
    <p class="meta small">We'll alert you if the time, gate or status changes. Sample data.</p>
  </section>`;
}

function watchScreen(id) {
  const w = watches.find((x) => x.id === id);
  if (!w) return notFound();
  view.innerHTML = `
    <a class="back" href="#/">← Your watches</a>
    <div style="display:grid;gap:4px">
      <h1>${esc(title(w))}</h1>
      <p class="muted">${esc(city(w, "from"))} to ${esc(city(w, "to"))} · ${esc(cabin(w))} · ${esc(w.when)} · ${esc(w.trip)}${airlinesNote(w)}</p>
    </div>
    <section class="card${w.status === "drop" ? " gold" : ""}" aria-label="Price">
      <div class="row"><span class="price">${w.price === null ? "No price yet" : money(w.price)}</span>${chip(w)}</div>
      ${w.usual ? `<p class="muted">Usually ${money(w.usual)} · you'd save about ${money(Math.max(0, w.usual - w.price))}</p>` : `<p class="muted">We're still learning the usual price for this ${w.kind}. ${w.target ? `Your alert: below ${money(w.target)}.` : ""}</p>`}
      ${w.price === null ? `<p class="muted small">First prices arrive within about 6 hours of adding a watch.</p>` : chart(w)}
      <p class="meta small">Checked ${ago(w.lastCheckedMin)}, several times a day · ${seatsText(w, true)}Sample data</p>
      <details>
        <summary>How we decide it's a real drop</summary>
        <p class="muted small">The usual price is the middle price of every check in the last 14 days. We call it a drop when today's price is at least 15% and ${money(findCabin(w.cabin).minDrop)} below that (the dollar amount for ${esc(cabinLower(w))}), and only once we've seen at least 20 prices over 7 days. Until then, we only alert you if a price beats your own target.</p>
      </details>
    </section>
    ${windowCard(w)}
    ${freeDelayCard(w)}
    ${w.tracking && !onPro() ? upgradeCard(`<strong>Live flight status is on Pro.</strong> Delays, gate changes and cancellations for this flight, sent to you as they happen. $12 a month.`) : trackingCard(w)}
    <div class="btn-row">
      <button class="btn ghost" type="button" id="pause">${w.paused ? "Resume this watch" : "Pause this watch"}</button>
      <a class="btn ghost" href="#/alert/${w.id}">Preview the alert</a>
    </div>
    <p class="muted small">${SAMPLE_NOTE}</p>`;
  document.getElementById("pause").addEventListener("click", () => {
    w.paused = !w.paused;
    toast(w.paused ? `Paused. No alerts for ${title(w)} until you resume.` : `Watching ${title(w)} again.`);
    watchScreen(id);
  });
  setActions(`<button class="btn primary" type="button" disabled>See this fare</button><p class="meta small" style="text-align:center;margin:0">${NO_LIVE}. On real data this opens the airline's own page for this fare.</p>`);
}

// ---------- Alert email preview ----------
function alertScreen(id) {
  const w = watches.find((x) => x.id === id);
  if (!w) return notFound();
  if (w.price === null) {
    view.innerHTML = `<a class="back" href="#/w/${w.id}">← Back to this watch</a><h1>No alert yet</h1>
      <p class="muted">We haven't seen a price for ${esc(title(w))} yet. Once we have, you'll be able to preview its alert here.</p>`;
    return setActions("");
  }
  const deal = w.status === "drop" || w.status === "target";
  const was = w.usual ? `(was usually ${money(w.usual)})` : w.target ? `(your target ${money(w.target)})` : "";
  const windowLine = w.window.status === "estimate" ? `${w.window.text} ${w.window.chanceText}` : "How long it lasts: not enough history yet.";
  const subject = `${w.from}→${w.to} ${cabinLower(w)} ${money(w.price)} ${was}${w.window.status === "estimate" ? ` · ${w.window.text.split(". ")[0].toLowerCase()} left, ${w.window.confidence} confidence` : ""}`;
  view.innerHTML = `
    <a class="back" href="#/w/${w.id}">← Back to this watch</a>
    <h1>The alert email</h1>
    <p class="muted">${deal ? "This is what lands in your inbox the moment the price drops." : "This watch hasn't dropped, so no email would go out. Here's what one would look like."}</p>
    <article class="email" aria-label="Alert email preview">
      <header><span class="small" style="opacity:.75">From CabinWindow · Sample data</span><strong>${esc(subject)}</strong></header>
      <div class="body">
        <div><div class="eprice">${money(w.price)}</div><div>${esc(title(w))} · ${esc(cabinLower(w))} · ${esc(w.when)}</div></div>
        ${w.usual ? `<div>Usually ${money(w.usual)}. That's about ${money(w.usual - w.price)} less than normal for this route.</div>` : ""}
        ${w.seatsLeft !== null && !onFree() ? `<div>${w.seatsLeft} ${cabinLower(w)} seats left at this price, from the airline's seat map.</div>` : ""}
        <div class="ewindow"><strong>How long you have</strong><br>${esc(windowLine)}</div>
        <div class="ebtn" role="img" aria-label="See this fare button (${NO_LIVE})">See this fare</div>
        <div style="font-size:14px;color:#4A5568">Why you got this: you're watching ${esc(title(w))}, and today's price is well below its usual price.</div>
      </div>
      <footer><span>Pause this watch</span><span>Fewer alerts like this</span><span>Was this useful? Yes · No</span></footer>
    </article>
    <p class="muted small">${SAMPLE_NOTE} No email is sent from this prototype.</p>`;
  setActions("");
}

// ---------- Add a watch ----------
function addScreen() {
  view.innerHTML = `
    <a class="back" href="#/">← Your watches</a>
    <h1>Add a watch</h1>
    <form id="describe" class="card" novalidate>
      <label class="field"><span>Describe your trip <span class="muted small">(optional)</span></span>
        <textarea name="text" rows="2" maxlength="300" placeholder="Business class Denver to Islamabad in late March, under $3,000, Star Alliance only" aria-describedby="describe-msg"></textarea>
      </label>
      <button class="btn ghost" type="submit">Fill in the form for me</button>
      <p class="meta small" id="describe-msg" role="status"></p>
      <ul class="meta small" id="describe-notes" hidden></ul>
      <p class="meta small">AI fills in the form below from your words. You check it before anything is saved. Prices and alerts never come from AI.</p>
    </form>
    <form id="add" novalidate>
      <div class="seg" role="radiogroup" aria-label="What to watch">
        <label><input type="radio" name="kind" value="route" checked><span>A route</span></label>
        <label><input type="radio" name="kind" value="flight"><span>One flight${onFree() ? ` <span class="tag-plus">Plus</span>` : ""}</span></label>
      </div>

      <fieldset><legend>Cabin</legend>
        <div class="pills">${CABINS.map((c) => `<label><input type="radio" name="cabin" value="${c.id}" ${c.id === DEFAULT_CABIN ? "checked" : ""}><span>${c.name}</span></label>`).join("")}</div>
      </fieldset>

      <div id="route-fields" style="display:grid;gap:18px">
        ${picker("from", "From", "DEN", "Denver · Denver International Airport, United States")}
        ${picker("to", "To", "", "")}
        <fieldset><legend>When</legend>
          <div class="pills">
            <label><input type="radio" name="when" value="any" checked><span>Next 3 months</span></label>
            <label><input type="radio" name="when" value="month"><span>A month</span></label>
            <label><input type="radio" name="when" value="exact"><span>Exact dates</span></label>
          </div>
          <input type="month" name="month" aria-label="Month" hidden>
          <div class="two" id="exact" hidden><input type="date" name="out" aria-label="Leave"><input type="date" name="back" aria-label="Return"></div>
        </fieldset>
        <fieldset><legend>Trip</legend>
          <div class="pills">
            <label><input type="radio" name="trip" value="Round trip" checked><span>Round trip</span></label>
            <label><input type="radio" name="trip" value="One way"><span>One way</span></label>
          </div>
        </fieldset>
      </div>

      <div id="flight-fields" style="display:grid;gap:18px" hidden>
        <label class="field"><span>Flight number</span><input type="text" name="flight" placeholder="e.g. LH 481" autocomplete="off" autocapitalize="characters" aria-describedby="flight-err"><span class="hint">We'll fill in the route from the flight number.</span><span class="error" id="flight-err" hidden></span></label>
        <label class="field"><span>Date</span><input type="date" name="date" aria-describedby="date-err"><span class="error" id="date-err" hidden></span></label>
        <label class="switch"><span><strong>Also track live status</strong><br><span class="muted small">Delays, gate changes and cancellations</span></span><input type="checkbox" name="track" ${onPro() ? "checked" : "disabled"}></label>
        ${onPro() ? "" : `<p class="meta small">Live status is on Pro. <a href="#/plans">See plans</a></p>`}
      </div>

      <fieldset><legend>Airlines</legend>
        <div class="pills">
          <label><input type="radio" name="airmode" value="any" checked><span>Any airline</span></label>
          <label><input type="radio" name="airmode" value="only"><span>Only these</span></label>
          <label><input type="radio" name="airmode" value="avoid"><span>Avoid these</span></label>
        </div>
        <div id="air-pick" class="air-pick" hidden>
          <div class="pills" aria-label="Alliances">${ALLIANCES.map((al) => `<button type="button" class="pill-btn" data-alliance="${al}">+ ${al}</button>`).join("")}</div>
          <div class="field picker">
            <label for="f-airsearch" class="meta small" style="font-weight:500">Add an airline</label>
            <input id="f-airsearch" type="text" placeholder="Airline name or code, e.g. Emirates" autocomplete="off" spellcheck="false" aria-controls="l-air" aria-describedby="air-err">
            <ul id="l-air" class="air-results" role="listbox" aria-label="Matching airlines" hidden></ul>
          </div>
          <ul class="chosen" id="air-chosen" aria-label="Chosen airlines"></ul>
          <span class="error" id="air-err" hidden></span>
        </div>
      </fieldset>

      <fieldset><legend>Alert me</legend>
        <div class="pills">
          <label><input type="radio" name="alert" value="drop" checked><span>On any real drop</span></label>
          <label><input type="radio" name="alert" value="target"><span>Only below a price</span></label>
        </div>
        <label class="field" id="target-field" hidden><span class="muted small" style="font-weight:500">Alert me below</span><input type="number" name="target" inputmode="numeric" min="1" placeholder="$3,000" aria-describedby="target-err"><span class="error" id="target-err" hidden></span></label>
      </fieldset>
    </form>`;

  const f = document.getElementById("add");
  loadAirports().then((m) => { bindPicker(f.from, m); bindPicker(f.to, m); });
  const chosenAirlines = bindAirlines(f);
  const show = () => {
    const flight = f.kind.value === "flight";
    document.getElementById("route-fields").hidden = flight;
    document.getElementById("flight-fields").hidden = !flight;
    f.month.hidden = f.when.value !== "month";
    document.getElementById("exact").hidden = f.when.value !== "exact";
    document.getElementById("target-field").hidden = f.alert.value !== "target";
  };
  f.addEventListener("change", show);
  bindDescribe(f, chosenAirlines, show);
  setActions(`<p class="error" id="limit-err" role="alert" hidden style="text-align:center;margin:0"></p><button class="btn primary" type="submit" form="add">Start watching</button>`);

  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const errs = {};
    // Use the airport picked from the list; otherwise look up what was typed (a code, city or airport name).
    const code = (input) => {
      if (input.dataset.code && input.value.trim().toUpperCase() === input.dataset.code) return input.dataset.code;
      const a = airports?.findAirport(input.value);
      if (a) { input.dataset.code = a.code; input.dataset.city = a.city || a.name; }
      return a?.code;
    };
    let w;
    if (f.kind.value === "route") {
      const from = code(f.from), to = code(f.to);
      if (!from) errs.from = "We couldn't find that airport. Type a city or code, for example Denver or DEN.";
      if (!to) errs.to = f.to.value.trim() ? "We couldn't find that airport. Type a city or code, for example Islamabad or ISB." : "Where to? Type a city or airport code.";
      if (from && to && from === to) errs.to = "Pick a different airport from where you start.";
      const when = f.when.value === "month" && f.month.value ? `Any dates in ${new Date(f.month.value + "-01T12:00:00").toLocaleString("en-US", { month: "long", year: "numeric" })}`
        : f.when.value === "exact" && f.out.value ? `${f.out.value}${f.back.value ? ` to ${f.back.value}` : ""}` : "Any dates, next 3 months";
      w = { id: `new-${Date.now()}`, kind: "route", from, to, fromCity: f.from.dataset.city, toCity: f.to.dataset.city, when, trip: f.trip.value };
    } else {
      const m = f.flight.value.trim().toUpperCase().replace(/\s+/g, " ").match(/^([A-Z0-9]{2})\s?(\d{1,4})$/);
      if (!m) errs.flight = "Type the airline code and number, for example LH 481.";
      if (!f.date.value) errs.date = "Pick the date you fly.";
      w = { id: `new-${Date.now()}`, kind: "flight", flight: m ? `${m[1]} ${m[2]}` : "", from: "DEN", to: "…", when: f.date.value, trip: "One way, this flight only",
            tracking: f.track.checked ? { steps: ["Scheduled", "Check-in open", "Boarding", "Departed", "Landed"], current: 0, gate: "TBA", departs: "TBA", arrives: "TBA", delayMin: 0 } : null };
    }
    w.cabin = f.cabin.value;
    const target = f.alert.value === "target" ? Number(f.target.value) : null;
    if (f.alert.value === "target" && !(target > 0)) errs.target = "Type the most you'd pay, for example 3000.";
    const airlines = { mode: f.airmode.value, codes: [...chosenAirlines] };
    const airErr = document.getElementById("air-err");
    airErr.hidden = !(airlines.mode !== "any" && !airlines.codes.length);
    airErr.textContent = airErr.hidden ? "" : "Pick at least one airline, or choose Any airline.";
    if (!airErr.hidden && !Object.keys(errs).length) { document.getElementById("f-airsearch").focus(); return; }

    for (const name of ["from", "to", "flight", "date", "target"]) {
      const el = document.getElementById(`${name}-err`), input = f[name];
      if (!el) continue;
      el.hidden = !errs[name]; el.textContent = errs[name] ?? "";
      input.setAttribute("aria-invalid", errs[name] ? "true" : "false");
    }
    const first = Object.keys(errs)[0];
    if (first) { f[first].focus(); return; }
    const limitErr = document.getElementById("limit-err");
    const used = watches.length;
    const blocked = (onFree() && f.kind.value === "flight") ? "Watching one exact flight is on Plus." :
      used >= plan().watches ? `Your plan includes ${plan().watches} ${plan().watches === 1 ? "watch" : "watches"}, and you're using ${used}.` : "";
    limitErr.hidden = !blocked;
    limitErr.innerHTML = blocked ? `${blocked} <a href="#/plans">See plans</a>, or remove a watch first. (This is a preview, so nothing is charged.)` : "";
    if (blocked) { limitErr.scrollIntoView({ block: "center" }); return; }

    watches.unshift({ ...w, price: null, target, airlines, history: [], pastDrops: [], pastDropHours: [], nowDrop: {}, seatsLeft: null, seatsSource: null, lastCheckedMin: 0,
      status: "not-enough-history", usual: null, window: { status: "not-enough-history", hours: null, atLeast: null, under: null, confidence: null, basedOn: 0, chances: null, text: "Not enough history yet", chanceText: "" },
      simpleWindow: { status: "not-enough-history", hours: null, confidence: null, basedOn: 0, text: "Not enough history yet" },
      source: "sample", paused: false, fresh: true });
    location.hash = `#/new/${w.id}`;
  });
}

// ---------- Describe your trip (AI fills the form; the person checks it) ----------
function bindDescribe(f, chosenAirlines, show) {
  const d = document.getElementById("describe"), msg = document.getElementById("describe-msg"), notes = document.getElementById("describe-notes");
  const setRadio = (name, value) => { const el = f.querySelector(`input[name="${name}"][value="${value}"]`); if (el) el.checked = true; };
  const setAirport = (input, a) => {
    if (!a) return;
    input.value = a.code; input.dataset.code = a.code; input.dataset.city = a.city;
    const hint = document.getElementById(`${input.name}-hint`); if (hint) hint.textContent = a.city;
  };
  d.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = d.text.value.trim();
    notes.hidden = true;
    if (text.length < 3) { msg.textContent = "Type a sentence about your trip first."; d.text.focus(); return; }
    msg.textContent = "Reading your trip…";
    const btn = d.querySelector("button"); btn.disabled = true;
    try {
      const r = await fetch("/api/describe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.watch) { msg.textContent = data.message || "That didn't work. Fill in the form below instead."; return; }
      const w = data.watch;
      setRadio("kind", w.kind);
      setAirport(f.from, w.from); setAirport(f.to, w.to);
      if (w.flight) f.flight.value = w.flight;
      if (w.kind === "flight" && w.dateFrom) f.date.value = w.dateFrom;
      setRadio("cabin", w.cabin);
      if (w.dateFrom) { setRadio("when", "exact"); f.out.value = w.dateFrom; f.back.value = w.dateTo ?? ""; }
      setRadio("trip", w.trip);
      if (w.target) { setRadio("alert", "target"); f.target.value = w.target; }
      setRadio("airmode", w.airlines.mode);
      chosenAirlines.clear(); w.airlines.codes.forEach((c) => chosenAirlines.add(c)); chosenAirlines.repaint();
      show();
      msg.textContent = "Filled in from your description. Check each part, then tap Start watching.";
      notes.innerHTML = data.notes.map((n) => `<li>${esc(n)}</li>`).join(""); notes.hidden = !data.notes.length;
    } catch {
      msg.textContent = "Couldn't reach the trip helper. Fill in the form below instead.";
    } finally { btn.disabled = false; }
  });
}

// ---------- Just added ----------
function newScreen(id) {
  const w = watches.find((x) => x.id === id);
  if (!w) return notFound();
  view.innerHTML = `
    <div class="card gold" style="gap:12px">
      <span class="label">You're watching</span>
      <h1>${esc(title(w))}</h1>
      <p class="muted">${esc(cabin(w))} · ${esc(w.when)} · ${esc(w.trip)}${w.target ? ` · alert below ${money(w.target)}` : ""}</p>
      <p>We'll check ${esc(cabinLower(w))} fares several times a day. The first prices arrive within about 6 hours. ${w.target ? "" : "We need about a week of prices to learn the usual price, so real-drop alerts start after that."}</p>
      ${w.tracking ? `<p class="muted small">Live status tracking is on: we'll tell you about delays, gate changes and cancellations.</p>` : ""}
    </div>
    <p class="muted small">${SAMPLE_NOTE} In this prototype, nothing is actually being watched.</p>`;
  setActions(`<a class="btn primary" href="#/">See your watches</a>`);
}

// ---------- Airline choice ----------
function bindAirlines(f) {
  const chosen = new Set();
  const pick = document.getElementById("air-pick"), list = document.getElementById("air-chosen");
  const input = document.getElementById("f-airsearch"), results = document.getElementById("l-air");
  // A whole alliance shows as one tag; other airlines one tag each.
  const paint = () => {
    const whole = ALLIANCES.filter((al) => allianceMembers(al).every((c) => chosen.has(c)));
    const inWhole = new Set(whole.flatMap(allianceMembers));
    list.innerHTML = whole.map((al) => `<li><span>${al} · ${allianceMembers(al).length} airlines</span>
        <button type="button" data-remove-alliance="${al}" aria-label="Remove ${al}">×</button></li>`).join("")
      + [...chosen].filter((c) => !inWhole.has(c)).map((c) => `<li><span>${esc(airlineName(c))}</span>
        <button type="button" data-remove="${c}" aria-label="Remove ${esc(airlineName(c))}">×</button></li>`).join("");
  };
  f.addEventListener("change", (e) => { if (e.target.name === "airmode") pick.hidden = f.airmode.value === "any"; });
  pick.addEventListener("click", (e) => {
    const al = e.target.closest("[data-alliance]")?.dataset.alliance;
    if (al) { allianceMembers(al).forEach((c) => chosen.add(c)); paint(); toast(`Added ${al} airlines.`); }
    const rm = e.target.closest("[data-remove]")?.dataset.remove;
    if (rm) { chosen.delete(rm); paint(); }
    const rmAl = e.target.closest("[data-remove-alliance]")?.dataset.removeAlliance;
    if (rmAl) { allianceMembers(rmAl).forEach((c) => chosen.delete(c)); paint(); }
    const add = e.target.closest("[data-add]")?.dataset.add;
    if (add) { chosen.add(add); input.value = ""; results.hidden = true; paint(); input.focus(); }
  });
  input.addEventListener("input", () => {
    const found = searchAirlines(input.value);
    results.hidden = !input.value.trim();
    results.innerHTML = found.map((a) => `<li><button type="button" data-add="${a.code}"><b>${a.code}</b> ${esc(a.name)}${a.alliance ? ` <span class="meta small">· ${a.alliance}</span>` : ""}</button></li>`).join("")
      || `<li class="meta small" style="padding:12px">No airline matches. Try its full name.</li>`;
  });
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); results.querySelector("[data-add]")?.click(); } });
  chosen.repaint = () => { pick.hidden = f.airmode.value === "any"; paint(); };
  return chosen;
}

// ---------- Airport search box ----------
function picker(name, label, value, hint) {
  return `<div class="field picker">
    <label for="f-${name}">${label}</label>
    <input id="f-${name}" type="text" name="${name}" value="${esc(value)}" data-code="${esc(value)}" data-city="${value === "DEN" ? "Denver" : ""}"
      role="combobox" aria-expanded="false" aria-controls="l-${name}" aria-autocomplete="list" aria-describedby="${name}-hint ${name}-err"
      placeholder="City, airport or code" autocomplete="off" autocapitalize="off" spellcheck="false">
    <ul id="l-${name}" role="listbox" aria-label="${label} airports" hidden></ul>
    <span class="hint" id="${name}-hint">${esc(hint)}</span>
    <span class="error" id="${name}-err" hidden></span>
  </div>`;
}

function bindPicker(input, m) {
  const list = document.getElementById(input.getAttribute("aria-controls"));
  const hint = document.getElementById(`${input.name}-hint`);
  let items = [], active = -1;
  const close = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); active = -1; };
  const choose = (a) => {
    input.value = a.code; input.dataset.code = a.code; input.dataset.city = a.city || a.name;
    hint.textContent = `${a.city || a.name} · ${a.name}, ${a.country}`;
    input.setAttribute("aria-invalid", "false");
    document.getElementById(`${input.name}-err`).hidden = true;
    close();
  };
  const paint = () => {
    list.innerHTML = items.map((a, i) => `<li id="${list.id}-${i}" role="option" aria-selected="${i === active}" data-i="${i}">
      <span><b>${esc(a.code)}</b> ${esc(a.city || a.name)}</span><span class="meta small">${esc(a.name)}, ${esc(a.country)}</span></li>`).join("")
      || `<li class="meta small" aria-disabled="true">No airport matches “${esc(input.value)}”. Try the city name.</li>`;
    if (active >= 0) input.setAttribute("aria-activedescendant", `${list.id}-${active}`);
  };
  input.addEventListener("input", () => {
    input.dataset.code = ""; hint.textContent = "";
    items = m.searchAirports(input.value); active = items.length ? 0 : -1;
    list.hidden = !input.value.trim(); input.setAttribute("aria-expanded", String(!list.hidden));
    paint();
  });
  input.addEventListener("keydown", (e) => {
    if (list.hidden) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); active = (active + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length; paint(); }
    else if (e.key === "Enter" && items[active]) { e.preventDefault(); choose(items[active]); }
    else if (e.key === "Escape") close();
  });
  list.addEventListener("pointerdown", (e) => { const li = e.target.closest("[data-i]"); if (li) { e.preventDefault(); choose(items[li.dataset.i]); } });
  input.addEventListener("blur", () => {
    if (!input.dataset.code && items[0] && input.value.trim().toUpperCase() === items[0].code) choose(items[0]);
    close();
  });
}

// ---------- Plans ----------
const yearlyOff = () => { const p = PLANS.find((x) => x.recommended); return Math.round((yearlySaving(p) / (p.monthly * 12)) * 100); };
const tick = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4ADE80" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>`;
function plansScreen(period = "yearly") {
  view.innerHTML = `
    <a class="back" href="#/">← Your watches</a>
    <div style="display:grid;gap:6px">
      <h1>Plans</h1>
      <p class="muted">Watch any cabin, from economy to first. Plans start free.</p>
    </div>
    <div class="seg" role="radiogroup" aria-label="Billing">
      <label><input type="radio" name="period" value="monthly" ${period === "monthly" ? "checked" : ""}><span>Monthly</span></label>
      <label><input type="radio" name="period" value="yearly" ${period === "yearly" ? "checked" : ""}><span>Yearly · ${yearlyOff()}% off</span></label>
    </div>
    ${PLANS.map((p) => {
      const price = p.monthly === 0 ? "$0" : period === "yearly" ? `$${p.yearly}` : `$${p.monthly}`;
      const per = p.monthly === 0 ? "forever" : period === "yearly" ? `a year · about $${(p.yearly / 12).toFixed(2)} a month` : "a month";
      return `<section class="card${p.recommended ? " gold" : ""}" aria-label="${p.name} plan">
        <div class="row"><h2>${p.name}</h2>${p.recommended ? `<span class="chip target">Most popular pick</span>` : ""}</div>
        <div><span class="price">${price}</span> <span class="muted">${per}</span></div>
        ${period === "yearly" && p.monthly ? `<p class="small" style="color:var(--green)">Save $${yearlySaving(p)} a year compared with monthly</p>` : ""}
        <p class="muted">${esc(p.pitch)}</p>
        <ul class="ticks">${p.features.map((f) => `<li>${tick}<span>${esc(f)}</span></li>`).join("")}</ul>
        <a class="btn ${p.recommended ? "primary" : "ghost"}" href="/#join">Join the waitlist${p.monthly ? ` for ${p.name}` : ""}</a>
      </section>`;
    }).join("")}
    <p class="muted small">${esc(PLAN_STATUS)}</p>
    <details class="card">
      <summary>How we keep it cheap</summary>
      <p class="muted small">Our biggest cost is fare data, about $${(COSTS.perSearch * COSTS.searchesPerWatch).toFixed(2)} a month for each route we watch. When several members watch the same route, they share one search, so the cost is split. That's why plans have a set number of watches, and why we can charge less than most fare-alert services.</p>
    </details>`;
  view.querySelectorAll('input[name="period"]').forEach((r) => r.addEventListener("change", () => plansScreen(r.value)));
  setActions("");
}

// ---------- Alert settings ----------
const SETTINGS_KEY = "cw-settings";
function loadSettings() {
  try { return { when: "instant", which: "any", quiet: false, from: "22:00", to: "07:00", ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; }
  catch { return { when: "instant", which: "any", quiet: false, from: "22:00", to: "07:00" }; }
}
function settingsScreen() {
  const s = loadSettings();
  const radio = (name, value, label, sub) => `<label class="option"><input type="radio" name="${name}" value="${value}" ${s[name] === value ? "checked" : ""}>
    <span><strong>${label}</strong><span class="meta small">${sub}</span></span></label>`;
  view.innerHTML = `
    <a class="back" href="#/">← Your watches</a>
    <h1>Alert settings</h1>
    <form id="settings">
      <fieldset class="card"><legend>Preview the app as</legend>
        <div class="pills">${PLANS.map((p) => `<label><input type="radio" name="previewPlan" value="${p.id}" ${p.id === currentPlan ? "checked" : ""}><span>${p.name}</span></label>`).join("")}</div>
        <p class="meta small">For trying the prototype: see what each plan includes. Nothing is charged.</p>
      </fieldset>
      <fieldset class="card"><legend>How we reach you</legend>
        <label class="switch"><span><strong>Email</strong><br><span class="muted small">Your waitlist email</span></span><input type="checkbox" checked disabled></label>
        <label class="switch"><span><strong>Text message</strong><br><span class="muted small">Coming later</span></span><input type="checkbox" disabled></label>
      </fieldset>
      <fieldset class="card"><legend>When</legend>
        ${onFree() ? `<p class="meta small">On Free, alerts come in one summary a day at 8 am. <a href="#/plans">Instant alerts are on Plus.</a></p>` : radio("when", "instant", "The moment a fare drops", "Best for deals that vanish in hours")}
        ${radio("when", "daily", "One summary a day", "Every deal from the last 24 hours, at 8 am")}
      </fieldset>
      <fieldset class="card"><legend>Which drops</legend>
        ${radio("which", "any", "Any real drop", "15% and $150 or more below the usual price")}
        ${radio("which", "big", "Only big drops", "30% or more below the usual price")}
      </fieldset>
      <fieldset class="card"><legend>Quiet hours</legend>
        <label class="switch"><span><strong>Hold alerts overnight</strong><br><span class="muted small">We'll send them when quiet hours end</span></span><input type="checkbox" name="quiet" ${s.quiet ? "checked" : ""}></label>
        <div class="two" id="quiet-times" ${s.quiet ? "" : "hidden"}>
          <label class="field"><span class="meta small">From</span><input type="time" name="from" value="${s.from}"></label>
          <label class="field"><span class="meta small">To</span><input type="time" name="to" value="${s.to}"></label>
        </div>
      </fieldset>
    </form>
    <p class="muted small">Sample data: settings are kept on this device only, and no alerts are sent from this prototype.</p>`;
  const f = document.getElementById("settings");
  f.quiet.addEventListener("change", () => { document.getElementById("quiet-times").hidden = !f.quiet.checked; });
  f.addEventListener("change", (e) => {
    if (e.target.name !== "previewPlan") return;
    currentPlan = e.target.value;
    try { localStorage.setItem(PLAN_KEY, currentPlan); } catch { /* keep for this visit only */ }
    toast(`Previewing ${plan().name}.`);
    settingsScreen();
  });
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const next = { when: f.when ? f.when.value : "daily", which: f.which.value, quiet: f.quiet.checked, from: f.from.value, to: f.to.value };
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch { /* private mode: keep for this visit only */ }
    toast("Settings saved.");
  });
  setActions(`<button class="btn primary" type="submit" form="settings">Save settings</button>`);
}

// ---------- Trips: flights you're booked on (Pro) ----------
const hm = (min) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min`);
const inAir = (t) => { const p = flightProgress({ departed: t.departs, arrives: t.arrives, now: NOW }).share; return p > 0 && p < 1; };
const tripCabin = (t) => cabinName(t.cabin);

function tripLine(t) {
  if (inAir(t)) return `In the air · lands in ${hm(flightProgress({ departed: t.departs, arrives: t.arrives, now: NOW }).minutesLeft)}`;
  return `Departs ${esc(t.departsText)} · ${esc(t.status)}`;
}

function tripsScreen() {
  view.innerHTML = `
    <div style="display:grid;gap:6px">
      <h1>Your trips</h1>
      <p class="muted">Flights you're booked on. We follow each one before and during the flight.</p>
    </div>
    ${onPro() ? "" : upgradeCard(`<strong>Trips are on Pro.</strong> A live map in the air, airport security lines before you fly, and an upgrade watch for the cabin above yours. $12 a month.`)}
    ${TRIPS.map((t) => {
      const up = t.upgrade && onPro() ? `<div class="small">${esc(cabinName(t.upgrade.cabin))}: ${money(upgradeGap({ paid: t.paid, upperPrice: t.upgrade.price }))} more than your fare · ${t.upgrade.seatsLeft} seats left</div>` : "";
      return `<a class="card" href="#/trip/${t.id}">
        <div class="row"><span class="route">${esc(t.flight)} · ${esc(t.from)} → ${esc(t.to)}</span><span class="chip ${t.delayMin ? "target" : "drop"}">${t.delayMin ? `Delayed ${t.delayMin} min` : "On time"}</span></div>
        <div class="meta">${esc(tripCabin(t))} · ${tripLine(t)}</div>
        ${up}
        <div class="meta small">Sample data</div>
      </a>`;
    }).join("")}
    <p class="muted small">${SAMPLE_NOTE}</p>`;
  setActions("");
}

// The live map: the route as an arc, flown part solid, the plane's place on it.
function tracerCard(t) {
  const { share, minutesLeft } = flightProgress({ departed: t.departs, arrives: t.arrives, now: NOW });
  const P0 = [28, 96], C = [170, 8], P2 = [312, 96];
  const at = (k) => [0, 1].map((i) => (1 - share) ** 2 * P0[i] + 2 * (1 - share) * share * C[i] + share ** 2 * P2[i])[k];
  const d = `M${P0} Q${C} ${P2}`;
  return `<section class="card" aria-label="Live map">
    <div class="row"><h2>Live map</h2><span class="meta small">${Math.round(share * 100)}% of the way</span></div>
    <svg class="tracer" viewBox="0 0 340 124" role="img" aria-label="${esc(t.flight)} is ${Math.round(share * 100)}% of the way from ${esc(t.fromCity)} to ${esc(t.toCity)}, landing in ${hm(minutesLeft)}. Sample data.">
      <path d="${d}" fill="none" stroke="#3A4763" stroke-width="2" stroke-dasharray="4 6"/>
      <path d="${d}" fill="none" stroke="#F2F4F8" stroke-width="2.5" pathLength="1" stroke-dasharray="${share.toFixed(3)} 1"/>
      <circle cx="${P0[0]}" cy="${P0[1]}" r="4" fill="#A9B4C6"/><circle cx="${P2[0]}" cy="${P2[1]}" r="4" fill="#A9B4C6"/>
      <circle cx="${at(0).toFixed(1)}" cy="${at(1).toFixed(1)}" r="11" fill="rgba(242,244,248,.14)"/><circle cx="${at(0).toFixed(1)}" cy="${at(1).toFixed(1)}" r="5.5" fill="#F2F4F8"/>
      <text x="${P0[0]}" y="118" text-anchor="middle">${esc(t.from)}</text><text x="${P2[0]}" y="118" text-anchor="middle">${esc(t.to)}</text>
    </svg>
    <div class="facts">
      <div class="fact"><span class="meta small">Altitude</span><b>${t.position.altitudeFt.toLocaleString("en-US")} ft</b></div>
      <div class="fact"><span class="meta small">Speed</span><b>${t.position.speedMph} mph</b></div>
      <div class="fact"><span class="meta small">Lands in</span><b>${hm(minutesLeft)}</b></div>
    </div>
    <p class="meta small">Position from the flight-data provider, updated ${ago(t.position.updatedMin)}. Sample data.</p>
  </section>`;
}

function securityCard(t) {
  const phase = upgradePhase({ departs: t.departs, now: NOW });
  if (inAir(t) || phase === "not-yet" || phase === "daily") return "";
  const line = AIRPORT_LINES[t.from], std = securityWait(line), pre = securityWait(line && { minutes: line.precheck, updatedMin: line.updatedMin });
  return `<section class="card" aria-label="Security lines">
    <h2>Security at ${esc(t.from)}</h2>
    ${std.status === "ok" ? `<div class="facts two-facts">
      <div class="fact"><span class="meta small">Standard</span><b>${esc(std.text)}</b></div>
      <div class="fact"><span class="meta small">TSA PreCheck</span><b>${esc(pre.text)}</b></div>
    </div>
    <p class="meta small">Updated ${ago(line.updatedMin)}. We hide wait times older than an hour rather than show an old number.</p>`
    : `<p class="muted">${esc(std.text)}.</p>`}
    <p class="meta small">Sample data. No wait-time source chosen yet, so this isn't live.</p>
  </section>`;
}

function upgradeWatchCard(t) {
  const up = t.upgrade, next = nextCabin(t.cabin);
  if (!next || NOW >= t.departs) return ""; // nothing to upgrade once the flight has left
  const phase = upgradePhase({ departs: t.departs, now: NOW });
  const when = { "not-yet": "We start checking 7 days before departure.", daily: "We check once a day until check-in opens.",
    "check-in": "Check-in is open. We check every few hours until 2 hours before departure.", closed: "Boarding soon. Upgrade checks have stopped." }[phase];
  if (!up || phase === "not-yet" || phase === "closed") {
    return `<section class="card" aria-label="Upgrade watch"><h2>Upgrade watch</h2><p class="muted">${esc(cabinName(next))} on this flight. ${when}</p></section>`;
  }
  const gap = upgradeGap({ paid: t.paid, upperPrice: up.price });
  return `<section class="card" aria-label="Upgrade watch">
    <div class="row"><h2>Upgrade watch</h2><span class="meta small">Checked ${ago(up.checkedMin)}</span></div>
    <span class="big">${esc(cabinName(up.cabin))}: ${money(gap)} more</span>
    <p class="muted">That's the price of a ${esc(cabinName(up.cabin).toLowerCase())} seat on ${esc(t.flight)} today (${money(up.price)}) minus the ${money(t.paid)} you paid for ${esc(tripCabin(t).toLowerCase())}.${up.seatsLeft != null ? ` ${up.seatsLeft} ${esc(cabinName(up.cabin).toLowerCase())} seats left, from the airline's seat map.` : ""}</p>
    <p class="small"><strong>Before you board:</strong> look for the airline's own upgrade offer in its app or at check-in. It may be cheaper than buying the seat, and only you can see it.</p>
    <p class="meta small">${when} Sample data.</p>
  </section>`;
}

function tripScreen(id) {
  const t = TRIPS.find((x) => x.id === id);
  if (!t) return notFound();
  view.innerHTML = `
    <a class="back" href="#/trips">← Your trips</a>
    <div style="display:grid;gap:4px">
      <h1>${esc(t.flight)} · ${esc(t.from)} → ${esc(t.to)}</h1>
      <p class="muted">${esc(t.fromCity)} to ${esc(t.toCity)} · ${esc(tripCabin(t))} · ${esc(t.departsText)} to ${esc(t.arrivesText)}</p>
    </div>
    <section class="card" aria-label="Flight status">
      <div class="row"><h2>${esc(t.status)}</h2><span class="chip ${t.delayMin ? "target" : "drop"}">${t.delayMin ? `Delayed ${t.delayMin} min` : "On time"}</span></div>
      <div class="facts">
        <div class="fact"><span class="meta small">Departs</span><b>${esc(t.departsText.split(" ").slice(0, 2).join(" "))}</b></div>
        <div class="fact"><span class="meta small">Arrives</span><b>${esc(t.arrivesText.split(" ").slice(0, 2).join(" "))}</b></div>
        <div class="fact"><span class="meta small">Gate</span><b>${esc(t.gate)}</b></div>
      </div>
      <p class="meta small">We'll alert you if the time, gate or status changes. Sample data.</p>
    </section>
    ${onPro() ? `${inAir(t) ? tracerCard(t) : ""}${securityCard(t)}${upgradeWatchCard(t)}`
      : upgradeCard(`<strong>The live map, security lines and upgrade watch are on Pro.</strong> $12 a month.`)}
    <p class="muted small">${SAMPLE_NOTE}</p>`;
  setActions(t.upgrade && onPro() && !inAir(t) ? `<button class="btn primary" type="button" disabled>See the ${esc(cabinName(t.upgrade.cabin).toLowerCase())} fare</button><p class="meta small" style="text-align:center;margin:0">${NO_LIVE}.</p>` : "");
}

function notFound() {
  view.innerHTML = `<h1>That watch isn't here</h1><p class="muted">It may have been removed.</p>`;
  setActions(`<a class="btn primary" href="#/">See your watches</a>`);
}

function route() {
  const [, screen, id] = location.hash.split("/");
  if (screen === "add") addScreen();
  else if (screen === "w") watchScreen(id);
  else if (screen === "alert") alertScreen(id);
  else if (screen === "new") newScreen(id);
  else if (screen === "plans") plansScreen();
  else if (screen === "settings") settingsScreen();
  else if (screen === "trips") tripsScreen();
  else if (screen === "trip") tripScreen(id);
  else listScreen();
  document.querySelectorAll("nav a").forEach((a) => a.toggleAttribute("aria-current", a.getAttribute("href") === `#/${screen}`));
  document.querySelectorAll("nav a[aria-current]").forEach((a) => a.setAttribute("aria-current", "page"));
  view.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
route();
