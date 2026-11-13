import { useEffect, useState } from "react";
import {
  CalendarDays,
  RefreshCw,
  Check,
  Plus,
  ExternalLink,
  LoaderCircle,
  Target,
} from "lucide-react";
import { api, today } from "../data.js";
import { useApp } from "../context.js";
import { PageHeading, Field, Empty } from "../components/ui.jsx";
import { prettyDate, hours } from "../components/utils.jsx";
export function Planner() {
  const { demo, subjects, setModal, notify } = useApp();
  const [plans, setPlans] = useState([]),
    [actions, setActions] = useState([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [form, setForm] = useState({
    goal: "Prepare consistently for my next assessment",
    kind: "routine",
    minutesPerDay: 90,
    days: 7,
    missedDays: 5,
    examDate: "",
  });
  const put = (key, value) => setForm((v) => ({ ...v, [key]: value }));
  const load = async () => {
    if (demo) return;
    try {
      const [p, a] = await Promise.all([
        api.get("/learning/plans"),
        api.get("/learning/notice-actions"),
      ]);
      setPlans(p.data);
      setActions(a.data);
    } catch {
      setError("Could not load your plans. Please try again.");
    }
  };
  useEffect(() => {
    load();
  }, [demo]);
  useEffect(() => {
    const handler = () => load();
    window.addEventListener("acadly-update", handler);
    return () => window.removeEventListener("acadly-update", handler);
  }, [demo]);
  const generate = async (e) => {
    e.preventDefault();
    if (demo) {
      notify("Sign in to create and save a personal study plan.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await api.post("/learning/plans", {
        ...form,
        examDate: form.examDate || undefined,
      });
      setPlans((p) => [r.data, ...p].slice(0, 10));
      notify("Your plan is ready. Adjust it to your energy and priorities.");
    } catch (e) {
      setError(e.response?.data?.message || "Could not build your plan.");
    } finally {
      setBusy(false);
    }
  };
  const taskDone = async (plan, task) => {
    try {
      const r = await api.patch(
        `/learning/plans/${plan._id}/tasks/${task._id}`,
        { done: !task.done },
      );
      setPlans((p) => p.map((x) => (x._id === plan._id ? r.data : x)));
    } catch {
      notify("Could not update this task.");
    }
  };
  const stepDone = async (action, step) => {
    try {
      const r = await api.patch(
        `/learning/notice-actions/${action._id}/steps/${step._id}`,
        { done: !step.done },
      );
      setActions((a) => a.map((x) => (x._id === action._id ? r.data : x)));
    } catch {
      notify("Could not update the checklist.");
    }
  };
  return (
    <>
      <PageHeading
        eyebrow="A CLEARER NEXT STEP"
        title="Find your study rhythm."
        description="Turn your progress and deadlines into a manageable plan."
      >
        <button className="secondary" onClick={() => setModal("log")}>
          <Plus size={16} />
          Log actual study
        </button>
      </PageHeading>
      <div className="planner-layout">
        <section className="panel plan-builder">
          <div className="section-heading">
            <div>
              <h2>Make a little room for progress</h2>
              <p>
                Plans respect your time budget and prioritize unfinished topics.
              </p>
            </div>
            <Target size={22} />
          </div>
          <form onSubmit={generate}>
            <div className="tabs plan-kind">
              {[
                ["routine", "Daily rhythm"],
                ["catch-up", "Catch up gently"],
              ].map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  className={form.kind === value ? "active" : ""}
                  onClick={() => put("kind", value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <Field
              label="What are you working toward?"
              required
              minLength={3}
              maxLength={200}
              value={form.goal}
              onChange={(e) => put("goal", e.target.value)}
            />
            <div className="form-grid">
              <Field label="Available focus time / day">
                <select
                  value={form.minutesPerDay}
                  onChange={(e) => put("minutesPerDay", Number(e.target.value))}
                >
                  {[30, 60, 90, 120, 180, 240, 360].map((n) => (
                    <option value={n} key={n}>
                      {hours(n)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Plan length">
                <select
                  value={form.days}
                  onChange={(e) => put("days", Number(e.target.value))}
                >
                  {[3, 5, 7, 14].map((n) => (
                    <option value={n} key={n}>
                      {n} days
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {form.kind === "catch-up" && (
              <Field
                label="Days away from studying"
                type="number"
                min={1}
                max={180}
                required
                value={form.missedDays}
                onChange={(e) => put("missedDays", Number(e.target.value))}
              />
            )}
            <Field
              label="Exam date (optional)"
              type="date"
              min={today()}
              value={form.examDate}
              onChange={(e) => put("examDate", e.target.value)}
            />
            <p className="small-text muted">
              A rule-based schedule built from your subjects and recorded
              progress, with 5-minute gaps between focus blocks. Catch-up plans
              include restart checkpoints. This estimates time; it does not
              assess mastery.
            </p>
            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}
            <button className="primary full-width" disabled={busy}>
              {busy ? (
                <LoaderCircle size={16} className="spin" />
              ) : form.kind === "catch-up" ? (
                <RefreshCw size={16} />
              ) : (
                <CalendarDays size={16} />
              )}
              Build my {form.kind === "catch-up" ? "catch-up" : "study"} plan
            </button>
          </form>
        </section>
        <section className="panel action-panel">
          <div className="section-heading">
            <div>
              <h2>From notices to next steps</h2>
              <p>Your saved university action checklists.</p>
            </div>
            <Check size={21} />
          </div>
          {actions.length ? (
            actions.map((action) => (
              <article key={action._id} className="notice-action">
                <div className="notice-meta">
                  <span className="category-text">UNIVERSITY ACTION</span>
                  {action.sample && <span className="sample-tag">Sample</span>}
                </div>
                <h3>{action.title}</h3>
                {action.deadline && (
                  <p className="action-deadline">
                    {action.sample ? "Example deadline" : "Deadline"}:{" "}
                    {prettyDate(action.deadline)}
                    {action.deadline.slice(0, 10) < today()
                      ? " · Passed; verify with your college"
                      : ""}
                  </p>
                )}
                {action.requiredDocuments.length > 0 && (
                  <p className="small-text muted">
                    Required documents stated in notice:{" "}
                    {action.requiredDocuments.join(", ")}
                  </p>
                )}
                {action.steps.map((step) => (
                  <label className="action-step" key={step._id}>
                    <input
                      type="checkbox"
                      checked={step.done}
                      onChange={() => stepDone(action, step)}
                    />
                    <span>{step.title}</span>
                  </label>
                ))}
                <a
                  className="text-link"
                  href={action.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Check official source
                  <ExternalLink size={13} />
                </a>
              </article>
            ))
          ) : (
            <Empty
              icon={CalendarDays}
              title="Keep a deadline in sight"
              text="Open a university notice and add its action checklist to your plan."
            />
          )}
        </section>
      </div>
      <div className="section-title">
        <h2>Recent plans</h2>
        <p>
          Check off your intentions here. Record time actually studied in the
          study tracker.
        </p>
      </div>
      {plans.length ? (
        plans.map((plan) => (
          <section className="panel saved-plan" key={plan._id}>
            <div className="section-heading">
              <div>
                <span className="eyebrow">
                  {plan.kind === "catch-up"
                    ? "YOUR RESTART PLAN"
                    : "YOUR STUDY RHYTHM"}
                </span>
                <h2>{plan.goal}</h2>
                <p>
                  {hours(plan.minutesPerDay)} available per day ·{" "}
                  {plan.days.length} days
                  {plan.kind === "catch-up"
                    ? ` · Restarting after ${plan.missedDays} days`
                    : ""}
                </p>
              </div>
            </div>
            <div className="plan-days">
              {plan.days.map((day) => (
                <article className="plan-day" key={day._id}>
                  <span className="plan-date">
                    <CalendarDays size={14} />
                    {prettyDate(day.date)}
                    {day.date === today() && <b>Today</b>}
                  </span>
                  {day.tasks.map((task) => (
                    <div
                      className={"plan-task " + (task.done ? "done" : "")}
                      key={task._id}
                    >
                      <button
                        className="task-toggle"
                        aria-label={
                          (task.done ? "Reopen " : "Complete ") + task.title
                        }
                        onClick={() => taskDone(plan, task)}
                      >
                        {task.done && <Check size={13} />}
                      </button>
                      <div>
                        <small>
                          {subjects.find((s) => s._id === task.subject)?.name ||
                            "Study block"}{" "}
                          · {task.duration} min
                          {task.review ? " · Revision" : ""}
                        </small>
                        <strong>{task.title}</strong>
                        <button
                          className="text-link"
                          onClick={() =>
                            setModal({
                              type: "log",
                              prefill: {
                                subject: task.subject,
                                topic: task.title,
                                duration: task.duration,
                              },
                            })
                          }
                        >
                          Log session
                          <Plus size={11} />
                        </button>
                      </div>
                    </div>
                  ))}
                </article>
              ))}
            </div>
          </section>
        ))
      ) : (
        <section className="panel">
          <Empty
            icon={Target}
            title="A plan that starts where you are"
            text="Add your subjects and topics, then build a realistic daily or catch-up plan."
          />
        </section>
      )}
    </>
  );
}
