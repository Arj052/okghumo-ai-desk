"use client";

import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Dashboard } from "@/lib/dashboard/data";
import { opLabels, type OpLang } from "@/lib/dashboard/labels";

/** OkGhumo coral-forward categorical palette for light mode. */
const SERIES = ["#E85342", "#18181B", "#10B981", "#F59E0B", "#FB7185", "#64748B"];
const SINGLE = "#E85342";
const AXIS = { stroke: "#64748B", fontSize: 13, tickLine: false, axisLine: false } as const;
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
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={inner} outerRadius={85} stroke="#ffffff" strokeWidth={2} isAnimationActive animationDuration={600}>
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
    <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm text-fg">
      {items.map((d) => (
        <li key={d.name} className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full" style={{ background: d.color }} aria-hidden="true" />
          <span className="text-slate">{d.name}</span>
          <span className="font-semibold">{d.value}</span>
        </li>
      ))}
    </ul>
  );
}

function ChartCard({ title, rows, tableLabel, children }: { title: string; rows: [string, number][]; tableLabel: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
      <h3 className="font-display text-lg font-bold text-fg">{title}</h3>
      <div className="mt-3">{children}</div>
      <details className="mt-3 text-sm text-slate">
        <summary className="cursor-pointer font-medium hover:text-fg">{tableLabel}</summary>
        <table className="mt-2 w-full text-left">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k} className="border-t border-border">
                <td className="py-1.5 text-fg">{k}</td>
                <td className="py-1.5 text-right font-semibold text-fg">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
