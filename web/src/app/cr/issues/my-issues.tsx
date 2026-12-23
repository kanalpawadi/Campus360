"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { CheckCircleIcon, InboxIcon, MapPinIcon, PlusIcon } from "@/components/icons";
import {
  Card,
  CategoryTag,
  CategoryTile,
  EmptyState,
  PriorityBadge,
  Spinner,
  StatusBadge,
  StatusSteps,
  buttonClass,
  formatDateTime,
  timeAgo,
} from "@/components/ui";
import { useIssues } from "@/lib/use-issues";
import { useProfile } from "@/lib/use-profile";

type QuickFilter = "all" | "open" | "resolved";

export function MyIssues() {
  const state = useProfile(["cr"]);
  const ready = state.status === "ready";
  const { issues, loading, error } = useIssues(ready);
  const [filter, setFilter] = useState<QuickFilter>("all");

  const stats = useMemo(() => {
    const open = issues.filter((i) => i.status !== "resolved").length;
    const urgent = issues.filter((i) => i.priority === "urgent" && i.status !== "resolved").length;
    const resolved = issues.filter((i) => i.status === "resolved").length;
    return { total: issues.length, open, urgent, resolved };
  }, [issues]);

  const visible = useMemo(() => {
    if (filter === "open") return issues.filter((i) => i.status !== "resolved");
    if (filter === "resolved") return issues.filter((i) => i.status === "resolved");
    return issues;
  }, [issues, filter]);

  if (state.status !== "ready") return <Spinner />;

  return (
    <AppShell profile={state.profile}>
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-accent-ink">Live tracking</p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Issues from {state.profile.classes?.name ?? "my class"}
            </h1>
            <p className="mt-1 flex items-center gap-2 text-sm text-ink-subtle">
              <span
                className="h-2 w-2 animate-pulse rounded-full"
                style={{ background: "var(--tone-emerald-solid)" }}
              />
              Updates automatically in real time
            </p>
          </div>
          <Link href="/cr" className={`${buttonClass} shadow-accent-pop`}>
            <PlusIcon className="h-4 w-4" />
            Report issue
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MiniStat label="Total" value={stats.total} />
          <MiniStat label="Open" value={stats.open} accent="var(--tone-amber-solid)" />
          <MiniStat label="Urgent" value={stats.urgent} accent="var(--tone-red-solid)" />
          <MiniStat label="Resolved" value={stats.resolved} accent="var(--tone-emerald-solid)" />
        </div>

        <div className="inline-flex rounded-xl border border-line bg-surface-muted p-1">
          {(
            [
              ["all", "All"],
              ["open", "Open"],
              ["resolved", "Resolved"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === key ? "bg-surface text-ink shadow-xs" : "text-ink-subtle hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && <p className="alert-error rounded-xl px-3.5 py-2.5 text-sm font-medium">{error}</p>}

        {loading ? (
          <Spinner label="Loading issues…" />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<InboxIcon className="h-6 w-6" />}
            title={filter === "all" ? "No issues reported yet" : `No ${filter} issues`}
            description={
              filter === "all"
                ? "When something breaks in your classroom or lab, report it here so the Principal gets alerted immediately."
                : "Try switching the filter to see other reports from your class."
            }
            action={
              filter === "all" ? (
                <Link href="/cr" className={buttonClass}>
                  <PlusIcon className="h-4 w-4" />
                  Report first issue
                </Link>
              ) : undefined
            }
          />
        ) : (
          <ul className="space-y-3.5">
            {visible.map((issue) => (
              <li key={issue.id}>
                <Card className="space-y-4 transition hover:border-line-strong">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <CategoryTile category={issue.category} />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <CategoryTag category={issue.category} />
                          <PriorityBadge priority={issue.priority} />
                        </div>
                        <p className="mt-1 font-semibold leading-snug text-ink">{issue.description}</p>
                        <p className="mt-1 inline-flex items-center gap-1 text-xs text-ink-subtle">
                          <MapPinIcon className="h-3.5 w-3.5" />
                          {issue.location} · {timeAgo(issue.created_at)}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={issue.status} />
                  </div>

                  {issue.photo_url && (
                    <a
                      href={issue.photo_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block overflow-hidden rounded-xl border border-line"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={issue.photo_url}
                        alt="Attached issue photo"
                        className="h-28 w-44 object-cover transition hover:scale-[1.03]"
                      />
                    </a>
                  )}

                  <div className="pt-1">
                    <StatusSteps status={issue.status} />
                  </div>

                  {issue.remark && (
                    <div className="rounded-xl border border-line bg-surface-muted px-3.5 py-2.5 text-sm text-ink-muted">
                      <span className="font-semibold text-ink">Principal&apos;s note:</span> {issue.remark}
                    </div>
                  )}

                  {issue.resolved_at && (
                    <p
                      className="inline-flex items-center gap-1.5 text-xs font-semibold"
                      style={{ color: "var(--tone-emerald-ink)" }}
                    >
                      <CheckCircleIcon className="h-3.5 w-3.5" />
                      Resolved {formatDateTime(issue.resolved_at)}
                    </p>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}

function MiniStat({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <Card className="px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">{label}</p>
      <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-ink" style={accent ? { color: accent } : undefined}>
        {value}
      </p>
    </Card>
  );
}
