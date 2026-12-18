"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartNoAxesCombined, RefreshCw, Download } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { request } from "@/lib/operations";

type Group = { name: string; value: number };
type Report = {
  days: number;
  asOf: string;
  totals: Record<string, number>;
  series: ({ date: string } & Record<string, string | number>)[];
  charts: Record<string, Group[]>;
  revenue: { currency: string; amount: string }[];
  ai: null | { meanMs: number; input: number; output: number; cost: number };
};
const colors = [
  "#0f766e",
  "#d97706",
  "#6366f1",
  "#0284c7",
  "#c24164",
  "#64748b",
  "#65a30d",
  "#9333ea",
  "#b45309",
  "#2563eb",
];
const panel =
  "bg-white border border-slate-200 p-5 sm:p-6 rounded-2xl shadow-sm min-w-0 break-inside-avoid";
const control =
  "border border-slate-200 bg-white rounded-xl px-3 py-2 text-sm text-slate-700";
const sections: Record<string, string[]> = {
  Scholarships: [
    "Award status",
    "Destination countries",
    "Degree levels",
    "Providers",
    "Academic fields",
  ],
  Applications: [
    "Application status",
    "Application route",
    "Student levels",
    "Mentorship status",
    "Notification read status",
  ],
  "AI & support": ["AI providers", "Model calls", "AI success"],
  Operations: [
    "Acquisition methods",
    "Run outcomes",
    "Review status",
    "Quality flags",
    "Webhook outcomes",
  ],
  Payments: ["Payment status", "Payment methods"],
};
function exportDaily(data: Report) {
  const keys = ["date", ...Object.keys(data.totals)];
  const csv = [
    keys.join(","),
    ...data.series.map((row) => keys.map((k) => row[k]).join(",")),
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "scholarconnect-" + data.days + "-days.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Distribution({ title, rows }: { title: string; rows: Group[] }) {
  const pie = /status|route|outcomes|success/i.test(title) && rows.length <= 6;
  const items = rows.map((r, i) => ({
    ...r,
    fill: colors[i],
    name:
      r.name === "True"
        ? title === "AI success"
          ? "Successful"
          : "Read"
        : r.name === "False"
          ? title === "AI success"
            ? "Failed"
            : "Unread"
          : r.name,
  }));
  return (
    <article className={panel}>
      <h3 className="font-bold text-slate-900">{title}</h3>
      {!items.length ? (
        <p className="text-sm text-slate-500 py-6">
          No records in this period.
        </p>
      ) : (
        <div
          className={pie ? "flex flex-wrap items-center gap-4 mt-4" : "mt-4"}
        >
          {pie && (
            <PieChart width={140} height={140}>
              <Pie
                data={items}
                nameKey="name"
                dataKey="value"
                innerRadius={42}
                outerRadius={66}
                paddingAngle={2}
                isAnimationActive={false}
              />
              <Tooltip />
            </PieChart>
          )}
          <div className="space-y-3 min-w-0 flex-1">
            {items.map((item, i) => (
              <div key={i}>
                <div className="flex gap-2 items-center text-sm">
                  <span
                    className="w-2 h-2 shrink-0 rounded-full"
                    style={{ background: item.fill }}
                  />
                  <span className="break-all">{item.name}</span>
                  <b className="ml-auto tabular-nums">
                    {item.value.toLocaleString()}
                  </b>
                </div>
                {!pie && (
                  <div className="rounded-full bg-slate-100 mt-1">
                    <div
                      className="rounded-full h-2"
                      style={{
                        width: (100 * item.value) / items[0].value + "%",
                        background: item.fill,
                      }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}

export default function ConsoleAnalytics({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { user } = useAuth();
  const [days, setDays] = useState(30);
  const [metric, setMetric] = useState("Users");
  const [style, setStyle] = useState("Area");
  const [section, setSection] = useState("Scholarships");
  const { data, error, isValidating, mutate } = useSWR<Report>(
    user?.is_staff
      ? "acquisition/analytics/?days=" + days + (compact ? "&compact=1" : "")
      : null,
    async (key: string) => (await request(key)).json(),
    { shouldRetryOnError: false, revalidateOnFocus: false },
  );
  if (!user?.is_staff) return null;
  const chartProps = {
    dataKey: metric,
    stroke: colors[0],
    strokeWidth: 2,
    isAnimationActive: false,
  };
  return (
    <section className="space-y-5 mb-10 text-slate-800 min-w-0">
      <header className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="flex gap-2 items-center font-bold text-xl">
            <ChartNoAxesCombined className="text-teal-700" />
            {compact ? "Daily activity" : "Platform analytics"}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {data
              ? data.series[0].date +
                " – " +
                data.asOf.slice(0, 10) +
                " UTC · Today is partial"
              : "Daily totals in UTC"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <select
            aria-label="Reporting period"
            className={control}
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            {[7, 30, 90, 365].map((d) => (
              <option key={d} value={d}>
                Last {d} days
              </option>
            ))}
          </select>
          <button
            className={control}
            aria-label="Refresh analytics"
            disabled={isValidating}
            onClick={() => void mutate()}
          >
            <RefreshCw
              size={16}
              className={isValidating ? "animate-spin" : ""}
            />
          </button>
          {compact ? (
            <Link className={control} href="/admin/analytics">
              All analytics →
            </Link>
          ) : (
            data && (
              <>
                <button
                  className={control + " flex items-center gap-2"}
                  onClick={() => exportDaily(data)}
                >
                  <Download size={15} />
                  Daily CSV
                </button>
                <button className={control} onClick={() => window.print()}>
                  Print / PDF
                </button>
              </>
            )
          )}
        </div>
      </header>
      {error && (
        <p role="alert" className="text-red-700">
          Could not load analytics. {error.message}{" "}
          <button className="underline" onClick={() => void mutate()}>
            Retry
          </button>
        </p>
      )}
      {!data && !error && <p role="status">Loading activity…</p>}
      {data && (
        <>
          <div className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm text-slate-600">
                  New {metric.toLowerCase()} · {days} days
                </p>
                <strong className="text-3xl">
                  {data.totals[metric].toLocaleString()}
                </strong>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  className={control}
                  aria-label="Trend metric"
                  value={metric}
                  onChange={(e) => setMetric(e.target.value)}
                >
                  {Object.keys(data.totals).map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                <select
                  aria-label="Chart type"
                  value={style}
                  className={control}
                  onChange={(e) => setStyle(e.target.value)}
                >
                  {["Area", "Line", "Bar"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
            {data.totals[metric] === 0 ? (
              <p className="py-10 text-center text-slate-500">
                No {metric.toLowerCase()} recorded in this period.
              </p>
            ) : (
              <div
                className="mt-4 w-full min-w-0"
                style={{ height: compact ? 195 : 270 }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={data.series}
                    margin={{ left: -16, right: 16, top: 10 }}
                  >
                    <CartesianGrid
                      vertical={false}
                      stroke="#e2e8f0"
                      strokeDasharray="4 4"
                    />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(v) => String(v).slice(5)}
                      minTickGap={30}
                      fontSize={11}
                    />
                    <YAxis allowDecimals={false} fontSize={11} />
                    <Tooltip />
                    {style === "Bar" ? (
                      <Bar {...chartProps} fill={colors[0]} />
                    ) : style === "Line" ? (
                      <Line {...chartProps} dot={days <= 30} />
                    ) : (
                      <Area {...chartProps} fill="#99f6e4" fillOpacity={0.52} />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {Object.entries(data.totals).map(([k, n]) => (
                <button
                  key={k}
                  aria-pressed={metric === k}
                  onClick={() => setMetric(k)}
                  className={
                    "px-3 py-2 rounded-lg text-xs " +
                    (metric === k
                      ? "bg-teal-800 text-white"
                      : "bg-slate-100 hover:bg-teal-50")
                  }
                >
                  {k} <b>{n.toLocaleString()}</b>
                </button>
              ))}
            </div>
          </div>
          {!compact && (
            <>
              <nav className="flex gap-2 flex-wrap">
                {Object.keys(sections).map((k) => (
                  <button
                    key={k}
                    aria-pressed={section === k}
                    className={
                      control +
                      (section === k ? " !bg-teal-800 !text-white" : "")
                    }
                    onClick={() => setSection(k)}
                  >
                    {k}
                  </button>
                ))}
              </nav>
              <p className="text-sm text-slate-500">
                Records created in this period, grouped by current status or
                attribute. Up to 10 leading categories. Mentors count newly
                created profiles marked as mentors. Questions count retained
                student chat messages.
              </p>
              {section === "AI & support" && data.ai && (
                <div className={panel}>
                  Mean latency {Math.round(data.ai.meanMs)} ms · Reported tokens{" "}
                  {data.ai.input} in / {data.ai.output} out · Estimated USD{" "}
                  {data.ai.cost.toFixed(5)}
                  <p className="text-xs text-slate-500">
                    Missing token usage or pricing is counted as zero.
                  </p>
                </div>
              )}
              {section === "Payments" && (
                <div className={panel}>
                  <h3 className="font-bold">Completed payment amounts</h3>
                  {data.revenue.length
                    ? data.revenue.map((r) => (
                        <p key={r.currency}>
                          {r.currency} {r.amount}
                        </p>
                      ))
                    : "No completed payments."}
                </div>
              )}
              <div className="grid lg:grid-cols-2 gap-4">
                {sections[section].map((title) => (
                  <Distribution
                    key={title}
                    title={title}
                    rows={data.charts[title]}
                  />
                ))}
              </div>
              <div className="flex gap-4 flex-wrap text-teal-800 underline">
                <Link href="/admin/data/analytics">
                  Active scholarship breakdown
                </Link>
                <Link href="/admin/data/graph">Explore relationships</Link>
                <Link href="/admin/data/quality">Review data quality</Link>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
