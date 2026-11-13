import { useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useApp } from "../context.js";
import { dayAgo } from "../data.js";
import { prettyDate, hours } from "./utils.jsx";

export function WeeklyChart({ large = false }) {
  const { summary } = useApp();
  const [range, setRange] = useState("7");
  const days = Array.from({ length: Number(range) }, (_, i) =>
    dayAgo(Number(range) - 1 - i),
  );
  const chart = days.map((d) => ({
    date: d,
    label: new Date(d + "T12:00:00").toLocaleDateString("en-IN", {
      weekday: "short",
      ...(range === "30" ? { day: "numeric" } : {}),
    }),
    minutes: (summary.activity.find((a) => a.date === d)?.minutes || 0) / 60,
  }));
  const total = chart.reduce((s, d) => s + d.minutes, 0);
  return (
    <section className="panel chart-panel">
      <div className="section-heading">
        <div>
          <h2>Study overview</h2>
          <p>A little consistency goes a long way.</p>
        </div>
        <select
          aria-label="Study chart range"
          value={range}
          onChange={(e) => setRange(e.target.value)}
        >
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
        </select>
      </div>
      <div className="chart-summary">
        <strong>
          {total.toFixed(1)}
          <small> hrs</small>
        </strong>
        <span>
          <i />
          Study time
        </span>
      </div>
      <div className="chart-wrap" style={{ height: large ? 310 : 186 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chart}
            margin={{ top: 12, right: 12, left: -25, bottom: 0 }}
          >
            <defs>
              <linearGradient id="lavender" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ad91cb" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#ad91cb" stopOpacity={0.015} />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="#efedf1"
              strokeDasharray="4 4"
            />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#99939f", fontSize: 11 }}
              tickMargin={12}
              minTickGap={25}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#aaa3af", fontSize: 11 }}
              tickFormatter={(v) => v + "h"}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                borderRadius: 12,
                border: "1px solid #eee",
                fontSize: 12,
              }}
              formatter={(v) => [`${Number(v).toFixed(1)} hours`, "Study time"]}
              labelFormatter={(l, p) =>
                p?.[0] ? prettyDate(p[0].payload.date) : l
              }
            />
            <Area
              type="monotone"
              dataKey="minutes"
              stroke="#9981ba"
              strokeWidth={2.5}
              fill="url(#lavender)"
              activeDot={{ r: 5, strokeWidth: 3, stroke: "white" }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
