const day = 86400000;
export const dateKey = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const addDays = (date, n) =>
  new Date(new Date(date + "T12:00:00Z").getTime() + n * day)
    .toISOString()
    .slice(0, 10);
// Transparent scheduling rules, not a claim that an AI verified mastery of a topic.
export function buildPlan({
  subjects,
  logs,
  minutesPerDay,
  days,
  kind,
  missedDays,
  goal,
  examDate,
  today = dateKey(),
}) {
  const latest = new Map();
  for (const l of logs) {
    const subject = String(l.subject?._id || l.subject);
    if (!latest.has(subject) || l.date > latest.get(subject))
      latest.set(subject, l.date);
  }
  const ordered = [...subjects].sort((a, b) =>
    (latest.get(String(a._id)) || "").localeCompare(
      latest.get(String(b._id)) || "",
    ),
  );
  const pending = ordered.flatMap((s) =>
    (s.topics.length
      ? s.topics.filter((t) => t.status !== "Completed")
      : [{ title: `Review ${s.name}` }]
    ).map((t) => ({
      subject: s._id,
      topicId: t._id,
      title: t.title,
      duration: 25,
      review: false,
      done: false,
    })),
  );
  if (!pending.length)
    for (const s of ordered)
      pending.push({
        subject: s._id,
        title: `Revision: ${s.name}`,
        duration: 25,
        review: true,
        done: false,
      });
  const count = examDate
    ? Math.min(
        days,
        Math.max(
          1,
          Math.floor(
            (new Date(examDate + "T12:00:00Z") -
              new Date(today + "T12:00:00Z")) /
              day,
          ) + 1,
        ),
      )
    : days;
  let cursor = 0;
  const schedule = [];
  const restart =
    kind === "catch-up"
      ? logs.filter((l) => l.date <= addDays(today, -missedDays)).slice(0, 7)
      : [];
  for (let i = 0; i < count; i++) {
    let budget = minutesPerDay;
    const tasks = [];
    if (kind === "catch-up" && budget >= 30 && ordered.length) {
      const checkpoint = restart[i % Math.max(1, restart.length)];
      const subject =
        ordered.find(
          (s) =>
            String(s._id) ===
            String(checkpoint?.subject?._id || checkpoint?.subject),
        ) || ordered[i % ordered.length];
      tasks.push({
        subject: subject._id,
        title: checkpoint?.topic
          ? "Revisit: " + checkpoint.topic
          : "Restart checkpoint: " + subject.name,
        duration: 15,
        review: true,
        done: false,
      });
      budget -= 20;
    }
    while (budget >= 15 && pending.length) {
      const candidate = pending[cursor % pending.length];
      const duration = Math.min(25, budget);
      tasks.push({
        ...candidate,
        duration,
        review: candidate.review || cursor >= pending.length,
      });
      budget -= duration + 5;
      cursor++;
    }
    schedule.push({ date: addDays(today, i), tasks });
  }
  return {
    kind,
    goal,
    minutesPerDay,
    missedDays: kind === "catch-up" ? missedDays : 0,
    examDate,
    days: schedule,
  };
}
