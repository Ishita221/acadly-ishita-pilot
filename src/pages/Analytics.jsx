import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";
import { ChartNoAxesCombined, Download, Leaf } from "lucide-react";
import { useApp } from "../context.js";
import { dayAgo } from "../data.js";
import { prettyDate, hours } from "../components/utils.jsx";
import { PageHeading, Empty } from "../components/ui.jsx";
import { WeeklyChart } from "../components/WeeklyChart.jsx";

export function Analytics() {
  const { logs, subjects, summary, demo } = useApp();
  const total = summary.minutes;
  const chart = subjects.map((s) => ({
    name: s.name,
    minutes:
      (summary.subjects.find((v) => v.subject === s._id)?.minutes || 0) / 60,
  }));
  const download = () => {
    if (!demo) {
      window.location.assign(
        (import.meta.env.VITE_API_URL || "/api") + "/logs/export",
      );
      return;
    }
    const csv = [
      "Date,Subject,Topic,Minutes,Status,Notes",
      ...logs.map((l) =>
        [l.date, l.subject?.name, l.topic, l.duration, l.status, l.notes]
          .map(
            (v) =>
              '"' +
              String(v || "")
                .replaceAll('"', '""')
                .replace(/^[=+@-]/, "'$&") +
              '"',
          )
          .join(","),
      ),
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "acadly-study-history.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <PageHeading
        eyebrow="SEE HOW FAR YOU’VE COME"
        title="Your effort, in perspective."
        description="Find your rhythm. Celebrate your consistency."
      >
        <button className="secondary" onClick={download}>
          <Download size={16} />
          Export study history
        </button>
      </PageHeading>
      <div className="analytics-stats">
        {[
          ["Total study time", hours(total)],
          ["Study sessions", summary.sessions],
          ["Active study days", summary.activeDays],
          [
            "Average session",
            hours(summary.sessions ? Math.round(total / summary.sessions) : 0),
          ],
        ].map(([a, b]) => (
          <div className="stat-card" key={a}>
            <span className="muted">{a}</span>
            <strong>{b}</strong>
            <small>Across your recorded sessions</small>
          </div>
        ))}
      </div>
      <WeeklyChart large />
      <div className="analytics-bottom">
        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>Where your focus goes</h2>
              <p>Study hours by subject, across all sessions.</p>
            </div>
          </div>
          {total ? (
            <div className="chart-wrap" style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={chart}
                  margin={{ left: 0, right: 30, top: 10 }}
                >
                  <CartesianGrid horizontal={false} stroke="#f1edf4" />
                  <XAxis
                    type="number"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#999" }}
                    unit="h"
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#77707e" }}
                  />
                  <Tooltip
                    formatter={(v) => [
                      Number(v).toFixed(1) + " hours",
                      "Study time",
                    ]}
                  />
                  <Bar
                    dataKey="minutes"
                    fill="#b19bc8"
                    radius={[0, 5, 5, 0]}
                    barSize={23}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty
              icon={ChartNoAxesCombined}
              title="Your story is just beginning"
              text="Your study patterns will appear after your first session."
            />
          )}
        </section>
        <section className="panel consistency">
          <div className="section-heading">
            <div>
              <h2>Little steps add up</h2>
              <p>Your last 28 days of learning.</p>
            </div>
            <Leaf size={20} />
          </div>
          <div className="habit-grid">
            {Array.from({ length: 28 }, (_, i) => dayAgo(27 - i)).map((d) => {
              const minutes =
                summary.activity.find((a) => a.date === d)?.minutes || 0;
              return (
                <div
                  key={d}
                  tabIndex={0}
                  title={`${prettyDate(d)}: ${minutes} minutes`}
                  className={minutes ? "studied" : ""}
                  style={
                    minutes
                      ? { opacity: Math.min(0.45 + minutes / 180, 0.99) }
                      : {}
                  }
                >
                  <span>{new Date(d + "T12:00:00").getDate()}</span>
                </div>
              );
            })}
          </div>
          <div className="habit-legend">
            <span>No study logged</span>
            <i />
            <i />
            <i />
            <span>More focus</span>
          </div>
          <p className="gentle-note">
            Rest is part of the process, too. Your progress belongs to you.
          </p>
        </section>
      </div>
    </>
  );
}
