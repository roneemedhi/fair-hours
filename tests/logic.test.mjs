import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CITIES, painScore, computeSlots, rankSlots, buildRotation,
  generateIcs, rotationText, validateSelection, sanitiseSelection,
  sanitiseDuration, parseDateStr, addDays, getLocalParts,
} from "../assets/logic.js";

const byName = (names) => names.map((n) => CITIES.find((c) => c.name === n));

test("pain thresholds match the published scale", () => {
  assert.equal(painScore(9), 0);
  assert.equal(painScore(12), 0);
  assert.equal(painScore(16), 0);
  assert.equal(painScore(8), 1);
  assert.equal(painScore(17), 1);
  assert.equal(painScore(7), 2);
  assert.equal(painScore(18), 2);
  assert.equal(painScore(6), 4);
  assert.equal(painScore(19), 4);
  assert.equal(painScore(5), 6);
  assert.equal(painScore(20), 6);
  assert.equal(painScore(4), 8);
  assert.equal(painScore(21), 8);
  assert.equal(painScore(3), 10);
  assert.equal(painScore(0), 10);
  assert.equal(painScore(23), 10);
  assert.equal(painScore(10, true), 3, "weekend adds 3");
  assert.equal(painScore(2, true), 13);
});

test("validation rejects too few, too many, duplicates and unknown cities", () => {
  assert.equal(validateSelection(["London"]).ok, false);
  assert.equal(validateSelection(["London", "London"]).ok, false);
  assert.equal(validateSelection(CITIES.slice(0, 7).map((c) => c.name)).ok, false);
  assert.equal(validateSelection(["London", "Atlantis"]).ok, false);
  assert.equal(validateSelection(["London", "Berlin"]).ok, true);
  assert.deepEqual(sanitiseSelection("nonsense"), ["San Francisco", "London", "Bengaluru", "Singapore"]);
  assert.deepEqual(sanitiseSelection(["London", "London", "Berlin", "Nope"]), ["London", "Berlin"]);
  assert.equal(sanitiseDuration(45), 45);
  assert.equal(sanitiseDuration(17), 60);
  assert.equal(parseDateStr("2026-02-30"), null);
  assert.equal(parseDateStr("not-a-date"), null);
  assert.ok(parseDateStr("2026-12-29"));
  assert.equal(addDays("2026-12-29", 7), "2027-01-05");
});

test("local times are DST-correct via IANA zones", () => {
  // London is UTC+1 in July, UTC+0 in January.
  assert.equal(getLocalParts(new Date("2026-07-01T12:00:00Z"), "Europe/London").label, "13:00");
  assert.equal(getLocalParts(new Date("2026-01-15T12:00:00Z"), "Europe/London").label, "12:00");
  // Bengaluru keeps the half hour.
  assert.equal(getLocalParts(new Date("2026-12-29T14:00:00Z"), "Asia/Kolkata").label, "19:30");
});

test("ranking orders by total pain, then max pain, then spread", () => {
  const mk = (utcHour, pains) => ({
    utcHour,
    totalPain: pains.reduce((a, b) => a + b, 0),
    maxPain: Math.max(...pains),
    spread: Math.max(...pains) - Math.min(...pains),
    perCity: pains.map((pain, i) => ({ name: `C${i}`, pain })),
  });
  const ranked = rankSlots([mk(1, [0, 10]), mk(2, [4, 4]), mk(3, [2, 6]), mk(4, [0, 4])]);
  assert.deepEqual(ranked.map((s) => s.utcHour), [4, 2, 3, 1]);
});

test("computeSlots returns 24 ranked hourly slots with per-city pain", () => {
  const cities = byName(["San Francisco", "London", "Bengaluru", "Singapore"]);
  const slots = computeSlots({ cities, dateStr: "2026-12-29" });
  assert.equal(slots.length, 24);
  for (let i = 1; i < slots.length; i += 1) {
    assert.ok(slots[i - 1].totalPain <= slots[i].totalPain, "sorted by total pain");
  }
  for (const slot of slots) {
    assert.equal(slot.perCity.length, 4);
    assert.equal(slot.totalPain, slot.perCity.reduce((a, c) => a + c.pain, 0));
    assert.match(slot.utcLabel, /^\d{2}:00 UTC$/);
  }
  assert.throws(() => computeSlots({ cities, dateStr: "2026-13-01" }), /valid date/);
  assert.throws(() => computeSlots({ cities: byName(["London"]), dateStr: "2026-12-29" }), /at least 2/);
});

test("rotation balances cumulative pain better than repeating the best slot", () => {
  const cities = [{ name: "A" }, { name: "B" }];
  const slot = (utcHour, a, b) => ({
    utcHour, dateStr: "2026-12-29", utcLabel: `${String(utcHour).padStart(2, "0")}:00 UTC`,
    totalPain: a + b, maxPain: Math.max(a, b), spread: Math.abs(a - b),
    verdict: "test",
    perCity: [
      { name: "A", pain: a, weekday: "Tue", localLabel: "09:00" },
      { name: "B", pain: b, weekday: "Tue", localLabel: "17:00" },
    ],
  });
  const candidates = [slot(14, 0, 10), slot(15, 10, 0), slot(16, 6, 6)];
  const plan = buildRotation(candidates, cities, 4);
  assert.equal(plan.length, 4);
  const rotationMax = plan[3].maxCumulative;
  const repeatBestMax = 4 * 10; // repeating slot 14:00 leaves B at 40
  assert.ok(rotationMax < repeatBestMax, `rotation max ${rotationMax} beats repeating ${repeatBestMax}`);
  assert.equal(plan[3].cumulativeTotal, plan.reduce((sum, w) => sum + w.slot.totalPain, 0));
});

test("rotation over real cities keeps cumulative pain bounded and complete", () => {
  const cities = byName(["San Francisco", "London", "Bengaluru", "Singapore"]);
  const weekly = [0, 7, 14, 21].map((offset) =>
    computeSlots({ cities, dateStr: addDays("2026-12-29", offset) }).slice(0, 12));
  const plan = buildRotation(weekly, cities, 4);
  assert.equal(plan.length, 4);
  assert.deepEqual(plan.map((w) => w.dateStr), ["2026-12-29", "2027-01-05", "2027-01-12", "2027-01-19"]);
  for (const name of cities.map((c) => c.name)) {
    assert.ok(Number.isFinite(plan[3].cumulative[name]));
  }
});

test("ICS contains DTSTART, DTEND and SUMMARY in UTC", () => {
  const cities = byName(["London", "Bengaluru"]);
  const [best] = computeSlots({ cities, dateStr: "2026-12-29" });
  const ics = generateIcs({ slot: best, cities, durationMin: 45, stampISO: "2026-12-29T00:00:00.000Z" });
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /DTSTART:\d{8}T\d{6}Z/);
  assert.match(ics, /DTEND:\d{8}T\d{6}Z/);
  assert.match(ics, /SUMMARY:Team call/);
  assert.match(ics, /DTSTAMP:20261229T000000Z/);
  const start = /DTSTART:(\d{8}T\d{6}Z)/.exec(ics)[1];
  const end = /DTEND:(\d{8}T\d{6}Z)/.exec(ics)[1];
  const toDate = (s) => new Date(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T${s.slice(9, 11)}:${s.slice(11, 13)}:${s.slice(13, 15)}Z`);
  assert.equal((toDate(end) - toDate(start)) / 60000, 45);
});

test("rotation text lists every week and the honest limits", () => {
  const cities = byName(["London", "Singapore"]);
  const plan = buildRotation(computeSlots({ cities, dateStr: "2026-12-29" }).slice(0, 12), cities, 4);
  const text = rotationText(plan, cities, 60);
  for (const week of ["Week 1", "Week 2", "Week 3", "Week 4"]) assert.match(text, new RegExp(week));
  assert.match(text, /same weekday/i);
  assert.match(text, /holidays/i);
});
