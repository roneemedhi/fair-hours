import {
  CITIES, DEFAULT_CITIES, MIN_CITIES, MAX_CITIES,
  computeSlots, buildRotation, addDays, generateIcs, rotationText,
  sanitiseSelection, sanitiseDuration, validateSelection, parseDateStr,
} from "./logic.js";

const $ = (id) => document.getElementById(id);
const els = {
  select: $("city-select"), add: $("add-city"), date: $("date-input"),
  duration: $("duration-select"), chips: $("chips"), error: $("error"),
  slots: $("slots"), slotsEmpty: $("slots-empty"),
  head: $("rotation-head"), body: $("rotation-body"), rotationEmpty: $("rotation-empty"),
  copy: $("copy-rotation"), ics: $("download-ics"), txt: $("download-txt"),
  copyStatus: $("copy-status"), orbitDots: $("orbit-dots"),
  enquiry: $("enquiry"), adminBadge: $("admin-badge"),
};

const STORAGE_KEY = "fair-hours-v1";
let selected = [...DEFAULT_CITIES];
let durationMin = 60;
let currentPlan = [];
let currentCities = [];

function loadPersisted() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    selected = sanitiseSelection(parsed?.cities);
    durationMin = sanitiseDuration(parsed?.duration);
  } catch {
    selected = [...DEFAULT_CITIES];
    durationMin = 60;
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ cities: selected, duration: durationMin }));
  } catch { /* storage unavailable, app still works */ }
}

function todayLocal() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function showError(message) {
  els.error.textContent = message;
  els.error.hidden = !message;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function painBadge(pain) {
  const level = pain <= 2 ? "low" : pain <= 6 ? "med" : "high";
  return el("span", `badge badge-${level}`, `Pain ${pain}`);
}

function renderChips() {
  els.chips.replaceChildren();
  for (const name of selected) {
    const li = el("li", "chip");
    li.append(el("span", "", name));
    const remove = el("button", "", "Remove");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove ${name}`);
    remove.addEventListener("click", () => {
      if (selected.length <= MIN_CITIES) {
        showError("You need at least 2 cities. Add another city before removing this one.");
        return;
      }
      selected = selected.filter((n) => n !== name);
      persist();
      render();
    });
    li.append(remove);
    els.chips.append(li);
  }
}

function renderOrbit(cities) {
  const NS = "http://www.w3.org/2000/svg";
  els.orbitDots.replaceChildren();
  const radii = [58, 92, 126, 152, 75, 109];
  cities.forEach((city, i) => {
    const angle = (((city.approxOffset + 12) / 24) * 360 - 90) * (Math.PI / 180);
    const r = radii[i % radii.length];
    const x = 170 + r * Math.cos(angle);
    const y = 170 + r * Math.sin(angle);
    const dot = document.createElementNS(NS, "circle");
    dot.setAttribute("class", "dot");
    dot.setAttribute("cx", x.toFixed(1));
    dot.setAttribute("cy", y.toFixed(1));
    dot.setAttribute("r", "7");
    const title = document.createElementNS(NS, "title");
    title.textContent = city.name;
    dot.append(title);
    const label = document.createElementNS(NS, "text");
    label.setAttribute("class", "dot-label");
    label.setAttribute("x", x.toFixed(1));
    label.setAttribute("y", (y - 12).toFixed(1));
    label.textContent = city.name;
    els.orbitDots.append(dot, label);
  });
}

function renderSlots(slots) {
  els.slots.replaceChildren();
  slots.slice(0, 5).forEach((slot, i) => {
    const card = el("article", `slot-card${i === 0 ? " best" : ""}`);
    const head = el("div", "slot-head");
    head.append(el("span", "slot-utc", slot.utcLabel), el("span", "rank", i === 0 ? "Fairest" : `Option ${i + 1}`));
    card.append(head, el("p", "verdict", slot.verdict));
    const list = el("ul", "city-rows");
    for (const c of slot.perCity) {
      const li = document.createElement("li");
      const left = el("span", "city-name", c.name);
      const right = el("span", "city-time", `${c.weekday} ${c.localLabel} `);
      right.append(painBadge(c.pain));
      li.append(left, right);
      list.append(li);
    }
    card.append(list, el("p", "total", `Total pain ${slot.totalPain} · worst city ${slot.maxPain}`));
    els.slots.append(card);
  });
  els.slotsEmpty.hidden = slots.length > 0;
}

function renderRotation(plan, cities) {
  els.head.replaceChildren();
  els.body.replaceChildren();
  const headRow = document.createElement("tr");
  for (const label of ["Week", "Slot (UTC)", ...cities.map((c) => c.name)]) {
    headRow.append(el("th", "", label));
  }
  els.head.append(headRow);
  for (const entry of plan) {
    const row = document.createElement("tr");
    row.append(el("td", "", `Week ${entry.week}${entry.dateStr ? ` · ${entry.dateStr}` : ""}`));
    row.append(el("td", "", entry.slot.utcLabel));
    for (const c of entry.slot.perCity) {
      const cell = document.createElement("td");
      cell.append(
        el("div", "", `${c.weekday} ${c.localLabel}`),
        el("div", "city-time", `Pain ${c.pain} · cumulative ${entry.cumulative[c.name]}`),
      );
      row.append(cell);
    }
    els.body.append(row);
  }
  els.rotationEmpty.hidden = plan.length > 0;
}

function render() {
  renderChips();
  const cities = selected
    .map((name) => CITIES.find((c) => c.name === name))
    .filter(Boolean);
  currentCities = cities;
  renderOrbit(cities);
  const dateStr = els.date.value;
  const check = validateSelection(selected);
  if (!check.ok) {
    showError(check.error);
    currentPlan = [];
    renderSlots([]);
    renderRotation([], cities);
    return;
  }
  if (!parseDateStr(dateStr)) {
    showError("Enter a valid meeting date to see the fairest slots.");
    currentPlan = [];
    renderSlots([]);
    renderRotation([], cities);
    return;
  }
  showError("");
  try {
    const slots = computeSlots({ cities, dateStr });
    renderSlots(slots);
    const weeklyCandidates = [0, 7, 14, 21].map((offset) =>
      computeSlots({ cities, dateStr: addDays(dateStr, offset) }),
    );
    currentPlan = buildRotation(weeklyCandidates, cities, 4);
    renderRotation(currentPlan, cities);
  } catch (err) {
    showError(err instanceof Error ? err.message : "Something went wrong working out the slots.");
    currentPlan = [];
    renderSlots([]);
    renderRotation([], cities);
  }
}

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.append(area);
  area.select();
  const ok = document.execCommand("copy");
  area.remove();
  if (!ok) throw new Error("Copy was blocked by the browser.");
}

function init() {
  loadPersisted();
  for (const city of CITIES) {
    const option = document.createElement("option");
    option.value = city.name;
    option.textContent = city.name;
    els.select.append(option);
  }
  els.date.value = todayLocal();
  els.duration.value = String(durationMin);

  els.add.addEventListener("click", () => {
    const name = els.select.value;
    if (selected.includes(name)) {
      showError(`${name} is already selected. Pick a different city.`);
      return;
    }
    if (selected.length >= MAX_CITIES) {
      showError("Six cities is the maximum. Remove one before adding another.");
      return;
    }
    selected = [...selected, name];
    persist();
    render();
  });

  els.date.addEventListener("change", render);
  els.date.addEventListener("input", render);
  els.duration.addEventListener("change", () => {
    durationMin = sanitiseDuration(els.duration.value);
    persist();
  });

  els.copy.addEventListener("click", async () => {
    if (!currentPlan.length) {
      els.copyStatus.textContent = "Set at least 2 cities and a valid date first, then copy the rotation.";
      return;
    }
    try {
      await copyText(rotationText(currentPlan, currentCities, durationMin));
      els.copyStatus.textContent = "Rotation summary copied. Paste it into your team chat or doc.";
    } catch {
      els.copyStatus.textContent = "Copy was blocked. Use the .txt download instead, it has the same summary.";
    }
  });

  els.ics.addEventListener("click", () => {
    if (!currentPlan.length) {
      els.copyStatus.textContent = "Set at least 2 cities and a valid date first, then download the calendar file.";
      return;
    }
    download(
      "fair-hours-week-1.ics",
      generateIcs({ slot: currentPlan[0].slot, cities: currentCities, durationMin }),
      "text/calendar",
    );
    els.copyStatus.textContent = "Week 1 calendar file downloaded.";
  });

  els.txt.addEventListener("click", () => {
    if (!currentPlan.length) {
      els.copyStatus.textContent = "Set at least 2 cities and a valid date first, then download the rotation.";
      return;
    }
    download("fair-hours-rotation.txt", rotationText(currentPlan, currentCities, durationMin), "text/plain");
    els.copyStatus.textContent = "Rotation text file downloaded.";
  });

  window.addEventListener("admin-unlocked", () => {
    els.enquiry.hidden = true;
    els.adminBadge.hidden = false;
  });

  render();
}

init();
