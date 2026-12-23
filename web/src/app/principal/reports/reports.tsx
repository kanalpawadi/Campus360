"use client";

import { useMemo } from "react";
import { AppShell } from "@/components/app-shell";
import {
  CategoryIcon,
  ChartBarIcon,
  CheckCircleIcon,
  ClockIcon,
  InboxIcon,
} from "@/components/icons";
import { Card, Spinner } from "@/components/ui";
import { useIssues } from "@/lib/use-issues";
import { useProfile } from "@/lib/use-profile";
import { CATEGORY_LABEL, type IssueCategory } from "@/lib/types";

function formatMinutes(mins: number | null): string {
  if (mins === null) return "—";
  if (mins < 60) return `${Math.round(mins)} min`;
  const h = mins / 60;
  if (h < 24) return `${h.toFixed(1)} h`;
  return `${(h / 24).toFixed(1)} days`;
}

function average(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

export function Reports() {
  const state = useProfile(["principal", "admin"]);
  const ready = state.status === "ready";
  const { issues, loading } = useIssues(ready, 1000);

  const report = useMemo(() => {
    if (!ready) return null;
    const byCategory = new Map<IssueCategory, number>();
    const byClass = new Map<string, number>();
    const responseMins: number[] = [];
    const resolveMins: number[] = [];

    const days: { key: string; label: string; count: number }[] = [];
    for (let d = 13; d >= 0; d--) {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - d);
      days.push({
        key: date.toDateString(),
        label: date.toLocaleDateString(undefined, { day: "numeric", month: "short" }),
        count: 0,
      });
    }

    for (const i of issues) {
      byCategory.set(i.category, (byCategory.get(i.category) ?? 0) + 1);
      const cls = i.classes?.name ?? "Unknown";
      byClass.set(cls, (byClass.get(cls) ?? 0) + 1);
      const created = new Date(i.created_at).getTime();
      if (i.seen_at) responseMins.push((new Date(i.seen_at).getTime() - created) / 60000);
      if (i.resolved_at) resolveMins.push((new Date(i.resolved_at).getTime() - created) / 60000);
      const day = days.find((d) => d.key === new Date(i.created_at).toDateString());
      if (day) day.count++;
    }

    return {
      total: issues.length,
      resolved: issues.filter((i) => i.status === "resolved").length,
      avgResponse: average(responseMins),
      avgResolve: average(resolveMins),
      byCategory: [...byCategory.entries()].sort((a, b) => b[1] - a[1]),
      byClass: [...byClass.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10),
      days,
    };
  }, [issues, ready]);

  if (state.status !== "ready" || !report) return <Spinner />;

  const maxDay = Math.max(1, ...report.days.map((d) => d.count));
  const last14Total = report.days.reduce((a, d) => a + d.count, 0);

  return (
    <AppShell profile={state.profile}>
      <div className="space-y-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-accent-ink">Analytics</p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Campus reports</h1>
          <p className="mt-1 text-sm text-ink-subtle">Response speed, resolution trends, and frequent issue sources.</p>
        </div>

        {loading ? (
          <Spinner label="Crunching numbers…" />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi label="Total issues" value={String(report.total)} icon={<InboxIcon className="h-4 w-4" />} />
              <Kpi
                label="Resolved"
                value={String(report.resolved)}
                hint={report.total ? `${Math.round((report.resolved / report.total) * 100)}%` : undefined}
                icon={<CheckCircleIcon className="h-4 w-4" />}
              />
              <Kpi label="Avg. time to see" value={formatMinutes(report.avgResponse)} icon={<ClockIcon className="h-4 w-4" />} />
              <Kpi label="Avg. time to resolve" value={formatMinutes(report.avgResolve)} icon={<ChartBarIcon className="h-4 w-4" />} />
            </div>

            <Card className="p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-ink">Issues per day (last 14 days)</h2>
                  <p className="text-xs text-ink-subtle">Daily volume across all registered classes</p>
                </div>
                <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-bold tabular-nums text-accent-ink">
                  {last14Total} reported
                </span>
              </div>

              <div className="relative flex h-44 items-end gap-1.5 border-b border-line pb-0.5">
                {/* Horizontal guide lines */}
                <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-line/80" />
                <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-line/80" />

                {report.days.map((d) => (
                  <div
                    key={d.key}
                    className="group relative z-10 flex h-full flex-1 flex-col items-center justify-end gap-1"
                    title={`${d.label}: ${d.count}`}
                  >
                    <span className="text-[10px] font-bold tabular-nums text-ink-subtle transition group-hover:text-ink">
                      {d.count || ""}
                    </span>
                    <div
                      className="w-full max-w-[34px] rounded-t-lg transition-all group-hover:brightness-110"
                      style={{
                        height: `${(d.count / maxDay) * 86}%`,
                        minHeight: d.count ? 6 : 2,
                        background: d.count
                          ? "linear-gradient(180deg, var(--accent), var(--accent-hover))"
                          : "var(--surface-muted)",
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-2 flex gap-1.5">
                {report.days.map((d, idx) => (
                  <span key={d.key} className="flex-1 text-center text-[10px] font-medium text-ink-subtle">
                    {idx % 2 === 0 ? d.label : ""}
                  </span>
                ))}
              </div>
            </Card>

            <div className="grid gap-5 lg:grid-cols-2">
              <BarList
                title="By category"
                rows={report.byCategory.map(([k, v]) => ({
                  key: k,
                  label: CATEGORY_LABEL[k],
                  count: v,
                  icon: <CategoryIcon category={k} className="h-3.5 w-3.5" />,
                }))}
                total={report.total}
              />
              <BarList
                title="Top classes"
                rows={report.byClass.map(([cls, v]) => ({ key: cls, label: cls, count: v }))}
                total={report.total}
              />
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function Kpi({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ReactNode;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">{label}</p>
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-accent-soft text-accent-ink">{icon}</span>
      </div>
      <p className="mt-2 flex items-baseline gap-2 text-2xl font-extrabold tabular-nums text-ink sm:text-3xl">
        <span>{value}</span>
        {hint && (
          <span
            className="rounded-full px-2 py-0.5 text-xs font-bold"
            style={{ background: "var(--tone-emerald-bg)", color: "var(--tone-emerald-ink)" }}
          >
            {hint}
          </span>
        )}
      </p>
    </Card>
  );
}

function BarList({
  title,
  rows,
  total,
}: {
  title: string;
  rows: { key: string; label: string; count: number; icon?: React.ReactNode }[];
  total: number;
}) {
  return (
    <Card className="p-6">
      <h2 className="mb-4 text-base font-bold text-ink">{title}</h2>
      {rows.length === 0 ? (
        <p className="py-4 text-center text-sm text-ink-subtle">No data yet.</p>
      ) : (
        <ul className="space-y-3.5">
          {rows.map((r) => {
            const pct = Math.round((r.count / Math.max(1, total)) * 100);
            return (
              <li key={r.key}>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                  <span className="inline-flex items-center gap-2 font-medium text-ink">
                    {r.icon && (
                      <span className="grid h-6 w-6 place-items-center rounded-md bg-accent-soft text-accent-ink">
                        {r.icon}
                      </span>
                    )}
                    {r.label}
                  </span>
                  <span className="font-mono text-xs font-bold tabular-nums text-ink-muted">
                    {r.count} <span className="text-ink-subtle">({pct}%)</span>
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${pct}%`,
                      background: "linear-gradient(90deg, var(--accent), var(--accent-2))",
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
