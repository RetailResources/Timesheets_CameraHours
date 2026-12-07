import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { formatClock, formatCamera, formatDate, formatNumber, formatDuration, durationToMinutes, filterRows, filterDistrictRows, summarizeEmployees, sortRows } from "../public/lib.js";

test("formatClock", () => {
  assert.equal(formatClock("09:30:00"), "9:30 AM");
  assert.equal(formatClock("18:00:00"), "6:00 PM");
  assert.equal(formatClock("00:05:00"), "12:05 AM");
  assert.equal(formatClock("12:00:00"), "12:00 PM");
  assert.equal(formatClock(null), "—");
  assert.equal(formatClock("garbage"), "—");
});

test("formatCamera / formatDate / formatNumber", () => {
  assert.equal(formatCamera("2026-10-01T09:40:00"), "9:40");
  assert.equal(formatCamera(null), "—");
  assert.equal(formatDate("2026-10-01"), "10/01/2026");
  assert.equal(formatDate(""), "—");
  assert.equal(formatNumber(7.366944, 2), "7.37");
  assert.equal(formatNumber(34.9667, 1), "35.0");
  assert.equal(formatNumber(null), "—");
});

test("durations", () => {
  assert.equal(durationToMinutes("7:36"), 456);
  assert.equal(formatDuration("0:0"), "0:00");
  assert.equal(formatDuration("6:4"), "6:04");
  assert.equal(formatDuration(undefined), "—");
});

test("filter and sort", () => {
  const rows = [
    { employee: "B", date: "2026-10-02", hoursWorked: 5 },
    { employee: "A", date: "2026-10-01", hoursWorked: null },
    { employee: "AB", date: "2026-10-03", hoursWorked: 7 },
  ];
  assert.equal(filterRows(rows, { employee: "a" }).length, 2);
  assert.equal(filterRows(rows, { from: "2026-10-02", to: "2026-10-02" }).length, 1);
  assert.deepEqual(sortRows(rows, "hoursWorked", "desc").map((r) => r.employee), ["AB", "B", "A"]);
  assert.deepEqual(sortRows(rows, "hoursWorked", "asc").map((r) => r.employee), ["B", "AB", "A"]);
});

test("employee details combine district, store and title with employee and date filters", () => {
  const rows = [
    { employee: "Alex", district: "North", store: "One", title: "Lead", date: "2026-10-02" },
    { employee: "Alex", district: "South", store: "One", title: "Lead", date: "2026-10-02" },
    { employee: "Alex", district: "North", store: "Two", title: "Lead", date: "2026-10-02" },
    { employee: "Alex", district: "North", store: "One", title: "Associate", date: "2026-10-02" },
    { employee: "Alex", district: "North", store: "One", title: "Lead", date: "2026-10-03" },
    { employee: "Blake", district: "North", store: "One", title: "Lead", date: "2026-10-02" },
  ];
  assert.deepEqual(filterRows(rows, {
    district: "North", store: "One", title: "Lead", employee: "ale", from: "2026-10-02", to: "2026-10-02",
  }), [rows[0]]);
  assert.deepEqual(filterRows(rows, { district: "North", store: "One", title: "Lead" }),
    filterDistrictRows(rows, { district: "North", store: "One", title: "Lead" }));
  assert.deepEqual(filterRows(rows), rows);
});

test("district filters and employee summaries", () => {
  const rows = [
    { employee: "A", district: "North", store: "One", title: "Associate", date: "2026-10-01", hoursScheduled: 8, hoursWorked: 7, totalTime: "6:00", showroomTime: "4:30", backroomTime: "1:30" },
    { employee: "A", district: "North", store: "One", title: "Associate", date: "2026-10-02", hoursScheduled: 8, hoursWorked: 8, totalTime: "7:00", showroomTime: "5:00", backroomTime: "2:00" },
    { employee: "B", district: "South", store: "Two", title: "Lead", date: "2026-10-01", hoursScheduled: 8, hoursWorked: 8, totalTime: null, showroomTime: null, backroomTime: null },
  ];
  assert.equal(filterDistrictRows(rows, { district: "North", store: "One", title: "Associate", from: "2026-10-02" }).length, 1);
  assert.deepEqual(summarizeEmployees(rows.slice(0, 2)), [{
    employee: "A",
    title: "Associate",
    hoursScheduled: 16,
    hoursWorked: 15,
    totalMinutes: 780,
    showroomMinutes: 570,
    backroomMinutes: 210,
    totalTime: "13:00",
    showroomTime: "9:30",
    showroomPercent: 570 / 780 * 100,
    backroomTime: "3:30",
    backroomPercent: 210 / 780 * 100,
  }]);
  const noCameraTime = summarizeEmployees([rows[2]])[0];
  assert.equal(noCameraTime.totalTime, "0:00");
  assert.equal(noCameraTime.showroomPercent, null);
  assert.equal(noCameraTime.backroomPercent, null);
});

test("employee summaries display distinct titles without splitting totals", () => {
  const rows = [
    { employee: "A", title: "Lead", hoursWorked: 3 },
    { employee: "A", title: "Associate", hoursWorked: 4 },
    { employee: "A", title: " Lead ", hoursWorked: 2 },
    { employee: "A", title: "", hoursWorked: 1 },
    { employee: "B", hoursWorked: 2 },
  ];
  const result = summarizeEmployees(rows);
  assert.equal(result.length, 2);
  assert.equal(result[0].title, "Associate, Lead");
  assert.equal(result[0].hoursWorked, 10);
  assert.equal(result[1].title, "");
  assert.equal(filterDistrictRows(rows, { title: "Lead" }).length, 1);
});

test("generated data is well formed", () => {
  const data = JSON.parse(fs.readFileSync(new URL("../data/timesheets.json", import.meta.url)));
  assert.ok(data.length > 0);
  assert.ok(data.every((r) => r.employee && r.date));
  const withCamera = data.find((r) => r.cameraIn && r.actualIn && r.totalTime);
  assert.ok(withCamera, "expected at least one row with camera data");
  assert.match(formatClock(withCamera.actualIn), /^\d{1,2}:\d{2} [AP]M$/);
  assert.match(formatDuration(withCamera.totalTime), /^\d+:\d{2}$/);
});
