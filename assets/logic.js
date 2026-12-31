// Pure logic for Fair Hours. No DOM access, testable in Node.

export const CITIES = [
  { name: "San Francisco", tz: "America/Los_Angeles", approxOffset: -8 },
  { name: "New York", tz: "America/New_York", approxOffset: -5 },
  { name: "Toronto", tz: "America/Toronto", approxOffset: -5 },
  { name: "São Paulo", tz: "America/Sao_Paulo", approxOffset: -3 },
  { name: "London", tz: "Europe/London", approxOffset: 0 },
  { name: "Berlin", tz: "Europe/Berlin", approxOffset: 1 },
  { name: "Lagos", tz: "Africa/Lagos", approxOffset: 1 },
  { name: "Dubai", tz: "Asia/Dubai", approxOffset: 4 },
  { name: "Mumbai", tz: "Asia/Kolkata", approxOffset: 5.5 },
  { name: "Bengaluru", tz: "Asia/Kolkata", approxOffset: 5.5 },
  { name: "Singapore", tz: "Asia/Singapore", approxOffset: 8 },
  { name: "Hong Kong", tz: "Asia/Hong_Kong", approxOffset: 8 },
  { name: "Tokyo", tz: "Asia/Tokyo", approxOffset: 9 },
  { name: "Sydney", tz: "Australia/Sydney", approxOffset: 10 },
  { name: "Auckland", tz: "Pacific/Auckland", approxOffset: 12 },
  { name: "Honolulu", tz: "Pacific/Honolulu", approxOffset: -10 },
  { name: "Mexico City", tz: "America/Mexico_City", approxOffset: -6 },
  { name: "Reykjavik", tz: "Atlantic/Reykjavik", approxOffset: 0 },
];

export const DEFAULT_CITIES = ["San Francisco", "London", "Bengaluru", "Singapore"];
export const DURATIONS = [30, 45, 60, 90];
export const MIN_CITIES = 2;
export const MAX_CITIES = 6;

export function clampNumber(value, min = 0, max = 1000000, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function painScore(localHour, isWeekend = false) {
  const safeHour = clampNumber(localHour, -1000000, 1000000, 12);
  const h = ((Math.trunc(safeHour) % 24) + 24) % 24;
  let pain;
  if (h >= 9 && h <= 16) pain = 0;
  else if (h === 8 || h === 17) pain = 1;
  else if (h === 7 || h === 18) pain = 2;
  else if (h === 6 || h === 19) pain = 4;
  else if (h === 5 || h === 20) pain = 6;
  else if (h === 4 || h === 21) pain = 8;
  else pain = 10;
  return pain + (isWeekend ? 3 : 0);
}

export function verdictFor(totalPain, maxPain) {
  if (maxPain === 0) return "Comfortable for everyone";
  if (maxPain <= 2) return "Mild stretch for someone";
  if (maxPain <= 4) return "Early or late for someone";
  if (maxPain <= 6) return "Hard on at least one city";
  if (maxPain <= 8) return "Very hard on at least one city";
  return "Middle of the night for someone";
}

export function validateSelection(names) {
  if (!Array.isArray(names)) return { ok: false, error: "Choose between 2 and 6 cities." };
  const known = new Set(CITIES.map((c) => c.name));
  if (names.some((n) => !known.has(n))) return { ok: false, error: "One selected city is not in the preset list." };
  if (new Set(names).size !== names.length) return { ok: false, error: "That city is already selected. Pick a different city." };
  if (names.length < MIN_CITIES) return { ok: false, error: "Add at least 2 cities so there is someone to be fair between." };
  if (names.length > MAX_CITIES) return { ok: false, error: "Six cities is the maximum. Remove one before adding another." };
  return { ok: true, error: "" };
}

export function sanitiseSelection(value) {
  if (!Array.isArray(value)) return [...DEFAULT_CITIES];
  const known = new Set(CITIES.map((c) => c.name));
  const clean = [...new Set(value.filter((n) => typeof n === "string" && known.has(n)))].slice(0, MAX_CITIES);
  return clean.length >= MIN_CITIES ? clean : [...DEFAULT_CITIES];
}

export function sanitiseDuration(value) {
  const n = clampNumber(value, 0, 1000000, 60);
  return DURATIONS.includes(n) ? n : 60;
}

export function parseDateStr(dateStr) {
  if (typeof dateStr !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!m) return null;
  const [, y, mo, d] = m.map(Number);
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return { year: y, month: mo, day: d };
}

export function addDays(dateStr, days) {
  const p = parseDateStr(dateStr);
  if (!p) return null;
  const date = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
  return date.toISOString().slice(0, 10);
}

export function getLocalParts(utcDate, timeZone) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(utcDate);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? "";
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));
  const weekday = get("weekday");
  return {
    hour,
    minute,
    weekday,
    isWeekend: weekday === "Sat" || weekday === "Sun",
    label: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
  };
}

export function rankSlots(slots) {
  return [...slots].sort(
    (a, b) =>
      a.totalPain - b.totalPain ||
      a.maxPain - b.maxPain ||
      a.spread - b.spread ||
      a.utcHour - b.utcHour,
  );
}

function summariseSlot(slot) {
  const pains = slot.perCity.map((c) => c.pain);
  slot.totalPain = pains.reduce((a, b) => a + b, 0);
  slot.maxPain = Math.max(...pains);
  slot.spread = Math.max(...pains) - Math.min(...pains);
  slot.verdict = verdictFor(slot.totalPain, slot.maxPain);
  return slot;
}

export function computeSlots({ cities, dateStr }) {
  const parsed = parseDateStr(dateStr);
  if (!parsed) throw new Error("Enter a valid date.");
  const check = validateSelection(cities.map((c) => c.name));
  if (!check.ok) throw new Error(check.error);
  const slots = [];
  for (let utcHour = 0; utcHour < 24; utcHour += 1) {
    const start = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, utcHour));
    const perCity = cities.map((city) => {
      const local = getLocalParts(start, city.tz);
      return {
        name: city.name,
        tz: city.tz,
        localLabel: local.label,
        weekday: local.weekday,
        hour: local.hour,
        minute: local.minute,
        isWeekend: local.isWeekend,
        pain: painScore(local.hour, local.isWeekend),
      };
    });
    slots.push(
      summariseSlot({
        dateStr,
        utcHour,
        startUtcISO: start.toISOString(),
        utcLabel: `${String(utcHour).padStart(2, "0")}:00 UTC`,
        perCity,
      }),
    );
  }
  return rankSlots(slots);
}

/**
 * Fair 4-week rotation.
 * Accepts either one candidate list (reused each week) or an array of
 * per-week candidate lists, so callers can recompute across DST changes.
 * Searches the whole plan and picks the combination with the smallest
 * final spread between the most and least burdened city, then the lowest
 * highest cumulative pain, then the lowest total pain. That shares early
 * and late starts around instead of leaving one region at zero while
 * another region always suffers.
 */
export function buildRotation(candidates, cities, weeks = 4) {
  weeks = Math.min(4, Math.max(1, Math.trunc(clampNumber(weeks, 0, 1000000, 4)) || 4));
  const perWeek = Array.isArray(candidates?.[0])
    ? candidates
    : Array.from({ length: weeks }, () => candidates);
  const pools = [];
  for (let week = 0; week < weeks; week += 1) {
    const raw = perWeek[week] ?? perWeek[perWeek.length - 1] ?? [];
    const seen = new Map();
    for (const slot of raw) {
      const vector = cities.map((c) => slot.perCity.find((p) => p.name === c.name)?.pain ?? 0).join(",");
      if (!seen.has(vector)) seen.set(vector, slot);
    }
    pools.push([...seen.values()]);
  }
  if (pools.some((pool) => !pool.length)) return [];
  let best = null;
  const chosen = [];
  const cumulative = cities.map(() => 0);
  function search(week) {
    if (week === weeks) {
      const spread = Math.max(...cumulative) - Math.min(...cumulative);
      const key = [spread, Math.max(...cumulative), cumulative.reduce((a, b) => a + b, 0),
        chosen.reduce((sum, s) => sum + s.utcHour, 0)];
      if (!best || compareKeys(key, best.key) < 0) best = { key, slots: [...chosen] };
      return;
    }
    for (const slot of pools[week]) {
      cities.forEach((c, i) => { cumulative[i] += slot.perCity.find((p) => p.name === c.name)?.pain ?? 0; });
      chosen.push(slot);
      search(week + 1);
      chosen.pop();
      cities.forEach((c, i) => { cumulative[i] -= slot.perCity.find((p) => p.name === c.name)?.pain ?? 0; });
    }
  }
  search(0);
  const running = Object.fromEntries(cities.map((c) => [c.name, 0]));
  return best.slots.map((slot, i) => {
    for (const c of cities) running[c.name] += slot.perCity.find((p) => p.name === c.name)?.pain ?? 0;
    return {
      week: i + 1,
      dateStr: slot.dateStr ?? null,
      slot,
      cumulative: { ...running },
      cumulativeTotal: Object.values(running).reduce((a, b) => a + b, 0),
      maxCumulative: Math.max(...Object.values(running)),
    };
  });
}

function compareKeys(a, b) {
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

function icsDate(iso) {
  return iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function escapeIcs(text) {
  return String(text).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

export function generateIcs({ slot, cities, durationMin = 60, stampISO }) {
  durationMin = clampNumber(durationMin, 0, 1000000, 60);
  const start = new Date(slot.startUtcISO);
  const end = new Date(start.getTime() + durationMin * 60000);
  const lines = slot.perCity.map((c) => `${c.name}: ${c.weekday} ${c.localLabel} (pain ${c.pain})`);
  const description = [
    `Fair Hours slot, total pain ${slot.totalPain}. ${slot.verdict}.`,
    ...lines,
    "Pain scores are a planning guide, not a measure of anyone's actual availability. Check holidays separately.",
  ].join("\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Fair Hours//EN",
    "BEGIN:VEVENT",
    `UID:fair-hours-${icsDate(slot.startUtcISO)}@productbyronee.me`,
    `DTSTAMP:${icsDate(stampISO ?? new Date().toISOString())}`,
    `DTSTART:${icsDate(start.toISOString())}`,
    `DTEND:${icsDate(end.toISOString())}`,
    `SUMMARY:${escapeIcs(`Team call, fair rotation week 1 (${cities.map((c) => c.name).join(", ")})`)}`,
    `DESCRIPTION:${escapeIcs(description)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function rotationText(plan, cities, durationMin = 60) {
  durationMin = clampNumber(durationMin, 0, 1000000, 60);
  const out = [
    "Fair Hours, 4-week rotation",
    `Cities: ${cities.map((c) => c.name).join(", ")}`,
    `Duration: ${durationMin} minutes`,
    "",
  ];
  for (const entry of plan) {
    out.push(`Week ${entry.week}${entry.dateStr ? ` (${entry.dateStr})` : ""}: ${entry.slot.utcLabel}`);
    for (const c of entry.slot.perCity) {
      out.push(`  ${c.name}: ${c.weekday} ${c.localLabel}, pain ${c.pain}, cumulative ${entry.cumulative[c.name]}`);
    }
    out.push(`  Total pain this week: ${entry.slot.totalPain}. ${entry.slot.verdict}.`, "");
  }
  out.push(
    "Same weekday each week. Pain scores are a planning guide based on local start time, with a weekend penalty. Check public holidays and personal availability separately.",
  );
  return out.join("\n");
}
