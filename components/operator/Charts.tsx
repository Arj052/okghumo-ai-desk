"use client";

import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Dashboard } from "@/lib/dashboard/data";
import { opLabels, type OpLang } from "@/lib/dashboard/labels";

/** Categorical slots in fixed order (dataviz reference palette, validated for light mode). */
const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17"];
const SINGLE = "#257de0";
const AXIS = { stroke: "#666666", fontSize: 14, tickLine: false, axisLine: false } as const;
const TYPE_ORDER = ["enquiry", "booking_request", "group_change", "cancel_reschedule", "safety", "complaint"] as const;

export function Charts({ charts, lang }: { charts: Dashboard["charts"]; lang: OpLang }) {
  const labels = opLabels[lang];
  // Colour follows the ticket type, never its rank.
  const byType = charts.byType.map((d) => ({ name: labels.type[d.key], value: d.value, color: SERIES[TYPE_ORDER.indexOf(d.key)] }));
  const who = charts.who.map((d, i) => ({ name: d.key === "ai" ? labels.charts.ai : labels.charts.you, value: d.value, color: SERIES[i] }));

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <ChartCard title={labels.charts.asked} rows={byType.map((d) => [d.name, d.value])} tableLabel={labels.charts.table}>
        <Donut data={byType} inner={0} />
        <Legend items={byType} />
      </ChartCard>
      <ChartCard title={labels.charts.byHour} rows={charts.byHour.map((d) => [d.hour, d.value])} tableLabel={labels.charts.table}>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={charts.byHour} margin={{ top: 8, right: 8, bottom: 0, left: -20 }} barCategoryGap={2}>
            <XAxis dataKey="hour" {...AXIS} interval="preserveStartEnd" />
            <YAxis allowDecimals={false} {...AXIS} />
            <Tooltip cursor={{ fill: "#f2f2f2" }} formatter={(v) => [String(v), labels.charts.byHour]} />
            <Bar dataKey="value" fill={SINGLE} radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title={labels.charts.who} rows={who.map((d) => [d.name, d.value])} tableLabel={labels.charts.table}>
        <Donut data={who} inner={55} />
        <Legend items={who} />
      </ChartCard>
      <ChartCard title={labels.charts.topActivities} rows={charts.topActivities.map((d) => [d.name, d.value])} tableLabel={labels.charts.table}>
        <ResponsiveContainer width="100%" height={Math.max(120, charts.topActivities.length * 44)}>
          <BarChart data={charts.topActivities} layout="vertical" margin={{ top: 0, right: 32, bottom: 0, left: 0 }} barCategoryGap={8}>
            <XAxis type="number" hide allowDecimals={false} />
            <YAxis type="category" dataKey="name" width={170} {...AXIS} />
            <Tooltip cursor={{ fill: "#f2f2f2" }} formatter={(v) => [String(v), labels.charts.topActivities]} />
            <Bar dataKey="value" fill={SINGLE} radius={[0, 4, 4, 0]} maxBarSize={24} label={{ position: "right", fill: "#191919", fontSize: 14 }} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}

function Donut({ data, inner }: { data: { name: string; value: number; color: string }[]; inner: number }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <PieChart>
        <Tooltip formatter={(v, n) => [String(v), String(n)]} />
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={inner} outerRadius={85} stroke="#ffffff" strokeWidth={2} isAnimationActive={false}>
          {data.map((d) => (
            <Cell key={d.name} fill={d.color} />
          ))}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}

function Legend({ items }: { items: { name: string; value: number; color: string }[] }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-base">
      {items.map((d) => (
        <li key={d.name} className="flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded-sm" style={{ background: d.color }} aria-hidden="true" />
          <span>{d.name}</span>
          <span className="font-semibold">{d.value}</span>
        </li>
      ))}
    </ul>
  );
}

function ChartCard({ title, rows, tableLabel, children }: { title: string; rows: [string, number][]; tableLabel: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border-2 border-fg bg-white p-5">
      <h3 className="text-xl font-semibold">{title}</h3>
      <div className="mt-3">{children}</div>
      <details className="mt-3 text-base">
        <summary className="cursor-pointer underline">{tableLabel}</summary>
        <table className="mt-2 w-full text-left">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k} className="border-t border-fg/20">
                <td className="py-1">{k}</td>
                <td className="py-1 text-right font-semibold">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
