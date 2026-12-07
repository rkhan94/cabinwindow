// Cabin Window app prototype. Runs entirely on SAMPLE DATA from ./sample-data.js.
// Screens: #/ (your watches), #/add, #/w/<id> (one watch), #/alert/<id> (email preview).
import { WATCHES } from "./sample-data.js";
import { AIRPORTS, findAirport, airportCity } from "./airports.js";

const view = document.getElementById("view");
const actions = document.getElementById("actions");
const toastEl = document.getElementById("toast");
const watches = WATCHES.map((w) => ({ ...w, paused: false }));
const SAMPLE_NOTE = "Sample data: these fares are made up to show how the app works.";
const NO_LIVE = "No live fare on sample data";

const money = (n) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const city = (code) => airportCity(code);
const ago = (min) => (min < 1 ? "just now" : min < 60 ? `${min} min ago` : `${Math.round(min / 60)} h ago`);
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

function setActions(html) { actions.innerHTML = html ? `<div>${html}</div>` : ""; }

// ---------- Your watches ----------
function listScreen() {
  const order = { drop: 0, target: 1, normal: 2, "not-enough-history": 3 };
  const sorted = [...watches].sort((a, b) => (a.paused - b.paused) || (order[a.status] - order[b.status]));
  const deals = watches.filter((w) => !w.paused && (w.status === "drop" || w.status === "target")).length;
  view.innerHTML = `
    <div style="display:grid;gap:6px">
      <h1>Your watches</h1>
      <p class="muted">${deals ? `${deals} ${deals === 1 ? "fare is" : "fares are"} worth a look right now.` : "Nothing below the usual price right now. We'll tell you the moment that changes."}</p>
    </div>
    ${sorted.map((w) => `
      <a class="card${w.status === "drop" && !w.paused ? " gold" : ""}" href="#/w/${w.id}">
        <div class="row"><span class="route">${esc(title(w))}</span>${chip(w)}</div>
        <div class="row">
          <span class="price">${w.price === null ? "No price yet" : money(w.price)}${w.usual ? ` <span class="was">usually ${money(w.usual)}</span>` : ""}</span>
        </div>
        <div class="meta">${esc(w.when)} · ${esc(w.trip)}</div>
        ${w.status === "drop" && !w.paused ? `<div class="small"><span class="label">How long you have:</span> ${esc(w.window.text)}</div>` : ""}
        <div class="meta small">Checked ${ago(w.lastCheckedMin)} · ${w.seatsLeft !== null ? `${w.seatsLeft} business seats left · ` : ""}Sample data</div>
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
  return `<svg class="chart" viewBox="0 -8 ${W} ${H + 16}" role="img" aria-label="Business fare over the last ${days} days, now ${money(w.price)}${w.usual ? `, usually ${money(w.usual)}` : ""}">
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
    <p class="muted small">${esc(rest.join(". "))} Based on how long ${w.window.basedOn} past drops on this route lasted.</p>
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
      <p class="muted">${esc(city(w.from))} to ${esc(city(w.to))} · ${esc(w.when)} · ${esc(w.trip)}</p>
    </div>
    <section class="card${w.status === "drop" ? " gold" : ""}" aria-label="Price">
      <div class="row"><span class="price">${w.price === null ? "No price yet" : money(w.price)}</span>${chip(w)}</div>
      ${w.usual ? `<p class="muted">Usually ${money(w.usual)} · you'd save about ${money(Math.max(0, w.usual - w.price))}</p>` : `<p class="muted">We're still learning the usual price for this ${w.kind}. ${w.target ? `Your alert: below ${money(w.target)}.` : ""}</p>`}
      ${w.price === null ? `<p class="muted small">First prices arrive within about 6 hours of adding a watch.</p>` : chart(w)}
      <p class="meta small">Checked ${ago(w.lastCheckedMin)}, several times a day · ${w.seatsLeft !== null ? `${w.seatsLeft} business seats left (from the airline's seat map) · ` : ""}Sample data</p>
      <details>
        <summary>How we decide it's a real drop</summary>
        <p class="muted small">The usual price is the middle price of every check in the last 14 days. We call it a drop when today's price is at least 15% and $150 below that, and only once we've seen at least 20 prices over 7 days. Until then, we only alert you if a price beats your own target.</p>
      </details>
    </section>
    ${windowCard(w)}
    ${trackingCard(w)}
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
  const windowLine = w.window.status === "estimate" ? w.window.text : "How long it lasts: not enough history yet.";
  const subject = `${w.from}→${w.to} business ${money(w.price)} ${was}${w.window.status === "estimate" ? ` · ${w.window.text.split(". ")[0].toLowerCase()} left, ${w.window.confidence} confidence` : ""}`;
  view.innerHTML = `
    <a class="back" href="#/w/${w.id}">← Back to this watch</a>
    <h1>The alert email</h1>
    <p class="muted">${deal ? "This is what lands in your inbox the moment the price drops." : "This watch hasn't dropped, so no email would go out. Here's what one would look like."}</p>
    <article class="email" aria-label="Alert email preview">
      <header><span class="small" style="opacity:.75">From Cabin Window · Sample data</span><strong>${esc(subject)}</strong></header>
      <div class="body">
        <div><div class="eprice">${money(w.price)}</div><div>${esc(title(w))} · business · ${esc(w.when)}</div></div>
        ${w.usual ? `<div>Usually ${money(w.usual)}. That's about ${money(w.usual - w.price)} less than normal for this route.</div>` : ""}
        ${w.seatsLeft !== null ? `<div>${w.seatsLeft} business seats left at this price, from the airline's seat map.</div>` : ""}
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
  const opts = AIRPORTS.map(([c, town, name, country]) => `<option value="${c}">${esc(town || name)} · ${esc(name)}, ${esc(country)}</option>`).join("");
  view.innerHTML = `
    <a class="back" href="#/">← Your watches</a>
    <h1>Add a watch</h1>
    <form id="add" novalidate>
      <div class="seg" role="radiogroup" aria-label="What to watch">
        <label><input type="radio" name="kind" value="route" checked><span>A route</span></label>
        <label><input type="radio" name="kind" value="flight"><span>One flight</span></label>
      </div>
      <datalist id="airports">${opts}</datalist>

      <div id="route-fields" style="display:grid;gap:18px">
        <div class="two">
          <label class="field"><span>From</span><input type="text" name="from" value="DEN" list="airports" autocomplete="off" autocapitalize="characters" aria-describedby="from-err"><span class="error" id="from-err" hidden></span></label>
          <label class="field"><span>To</span><input type="text" name="to" list="airports" placeholder="City or code" autocomplete="off" autocapitalize="characters" aria-describedby="to-err"><span class="error" id="to-err" hidden></span></label>
        </div>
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
        <label class="switch"><span><strong>Also track live status</strong><br><span class="muted small">Delays, gate changes and cancellations</span></span><input type="checkbox" name="track" checked></label>
      </div>

      <fieldset><legend>Alert me</legend>
        <div class="pills">
          <label><input type="radio" name="alert" value="drop" checked><span>On any real drop</span></label>
          <label><input type="radio" name="alert" value="target"><span>Only below a price</span></label>
        </div>
        <label class="field" id="target-field" hidden><span class="muted small" style="font-weight:500">Alert me below</span><input type="number" name="target" inputmode="numeric" min="1" placeholder="$3,000" aria-describedby="target-err"><span class="error" id="target-err" hidden></span></label>
      </fieldset>
    </form>`;

  const f = document.getElementById("add");
  const show = () => {
    const flight = f.kind.value === "flight";
    document.getElementById("route-fields").hidden = flight;
    document.getElementById("flight-fields").hidden = !flight;
    f.month.hidden = f.when.value !== "month";
    document.getElementById("exact").hidden = f.when.value !== "exact";
    document.getElementById("target-field").hidden = f.alert.value !== "target";
  };
  f.addEventListener("change", show);
  setActions(`<button class="btn primary" type="submit" form="add">Start watching</button>`);

  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const errs = {};
    const code = (v) => findAirport(v)?.code;
    let w;
    if (f.kind.value === "route") {
      const from = code(f.from.value), to = code(f.to.value);
      if (!from) errs.from = "We couldn't find that airport. Type a city or code, for example Denver or DEN.";
      if (!to) errs.to = f.to.value.trim() ? "We couldn't find that airport. Type a city or code, for example Islamabad or ISB." : "Where to? Type a city or airport code.";
      if (from && to && from === to) errs.to = "Pick a different airport from where you start.";
      const when = f.when.value === "month" && f.month.value ? `Any dates in ${new Date(f.month.value + "-01T12:00:00").toLocaleString("en-US", { month: "long", year: "numeric" })}`
        : f.when.value === "exact" && f.out.value ? `${f.out.value}${f.back.value ? ` to ${f.back.value}` : ""}` : "Any dates, next 3 months";
      w = { id: `new-${Date.now()}`, kind: "route", from, to, when, trip: f.trip.value };
    } else {
      const m = f.flight.value.trim().toUpperCase().replace(/\s+/g, " ").match(/^([A-Z0-9]{2})\s?(\d{1,4})$/);
      if (!m) errs.flight = "Type the airline code and number, for example LH 481.";
      if (!f.date.value) errs.date = "Pick the date you fly.";
      w = { id: `new-${Date.now()}`, kind: "flight", flight: m ? `${m[1]} ${m[2]}` : "", from: "DEN", to: "…", when: f.date.value, trip: "One way, this flight only",
            tracking: f.track.checked ? { steps: ["Scheduled", "Check-in open", "Boarding", "Departed", "Landed"], current: 0, gate: "TBA", departs: "TBA", arrives: "TBA", delayMin: 0 } : null };
    }
    const target = f.alert.value === "target" ? Number(f.target.value) : null;
    if (f.alert.value === "target" && !(target > 0)) errs.target = "Type the most you'd pay, for example 3000.";

    for (const name of ["from", "to", "flight", "date", "target"]) {
      const el = document.getElementById(`${name}-err`), input = f[name];
      if (!el) continue;
      el.hidden = !errs[name]; el.textContent = errs[name] ?? "";
      input.setAttribute("aria-invalid", errs[name] ? "true" : "false");
    }
    const first = Object.keys(errs)[0];
    if (first) { f[first].focus(); return; }

    watches.unshift({ ...w, price: null, target, history: [], pastDropHours: [], seatsLeft: null, seatsSource: null, lastCheckedMin: 0,
      status: "not-enough-history", usual: null, window: { status: "not-enough-history", hours: null, confidence: null, basedOn: 0, text: "Not enough history yet" },
      source: "sample", paused: false, fresh: true });
    location.hash = `#/new/${w.id}`;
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
      <p class="muted">${esc(w.when)} · ${esc(w.trip)}${w.target ? ` · alert below ${money(w.target)}` : ""}</p>
      <p>We'll check business fares several times a day. The first prices arrive within about 6 hours. ${w.target ? "" : "We need about a week of prices to learn the usual price, so real-drop alerts start after that."}</p>
      ${w.tracking ? `<p class="muted small">Live status tracking is on: we'll tell you about delays, gate changes and cancellations.</p>` : ""}
    </div>
    <p class="muted small">${SAMPLE_NOTE} In this prototype, nothing is actually being watched.</p>`;
  setActions(`<a class="btn primary" href="#/">See your watches</a>`);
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
  else listScreen();
  view.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
route();
