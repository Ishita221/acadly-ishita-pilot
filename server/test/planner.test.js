import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPlan } from "../planner.js";
const subjects = [
  {
    _id: "subject-1",
    name: "Algorithms",
    topics: [
      { _id: "topic-1", title: "Graphs", status: "In progress" },
      { _id: "topic-2", title: "Trees", status: "Completed" },
    ],
  },
];
test("study plan respects daily budgets, excludes completed topics and never schedules past the exam", () => {
  const plan = buildPlan({
    subjects,
    logs: [],
    minutesPerDay: 90,
    days: 7,
    kind: "routine",
    goal: "Revision",
    examDate: "2026-11-15",
    today: "2026-11-13",
  });
  assert.equal(plan.days.length, 3);
  for (const d of plan.days) {
    assert.ok(d.date <= "2026-11-15");
    assert.ok(
      d.tasks.reduce((s, t) => s + t.duration, 0) +
        Math.max(0, d.tasks.length - 1) * 5 <=
        90,
    );
    assert.equal(
      d.tasks.some((t) => t.title === "Trees"),
      false,
    );
  }
});
test("catch-up includes a restart checkpoint while keeping the same time budget", () => {
  const plan = buildPlan({
    subjects,
    logs: [{ subject: "subject-1", topic: "Binary trees", date: "2026-11-07" }],
    minutesPerDay: 60,
    days: 3,
    kind: "catch-up",
    missedDays: 5,
    goal: "Restart",
    today: "2026-11-13",
  });
  assert.equal(plan.days[0].tasks[0].title, "Revisit: Binary trees");
  assert.equal(plan.days[0].tasks[0].duration, 15);
  assert.ok(
    plan.days.every(
      (d) =>
        d.tasks.reduce((s, t) => s + t.duration, 0) +
          Math.max(0, d.tasks.length - 1) * 5 <=
        60,
    ),
  );
});
