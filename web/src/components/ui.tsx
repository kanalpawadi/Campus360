"use client";

import type { ReactNode } from "react";
import { CATEGORY_LABEL, STATUS_LABEL, STATUS_STYLE, type Issue, type IssueStatus } from "@/lib/types";
import { CategoryIcon, CheckIcon } from "./icons";

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-ink-subtle">
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`campus-surface rounded-2xl p-5 ${className}`}>{children}</div>;
}

const STATUS_DOT: Record<IssueStatus, string> = {
  sent: "var(--tone-amber-solid)",
  seen: "#0ea5e9",
  in_progress: "var(--tone-violet-solid)",
  resolved: "var(--tone-emerald-solid)",
};

export function StatusBadge({ status }: { status: IssueStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_DOT[status] }} aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: Issue["priority"] }) {
  return priority === "urgent" ? (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold text-white shadow-xs"
      style={{ background: "var(--tone-red-solid)" }}
    >
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" aria-hidden />
      Urgent
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-ink-subtle">
      Normal
    </span>
  );
}

export function CategoryTag({ category }: { category: Issue["category"] }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-accent-ink">
      <CategoryIcon category={category} className="h-3.5 w-3.5" />
      {CATEGORY_LABEL[category]}
    </span>
  );
}

export function CategoryTile({ category, size = "md" }: { category: Issue["category"]; size?: "sm" | "md" }) {
  const dims = size === "sm" ? "h-8 w-8 rounded-lg" : "h-10 w-10 rounded-xl";
  const icon = size === "sm" ? "h-4 w-4" : "h-5 w-5";
  return (
    <span
      className={`grid shrink-0 place-items-center bg-accent-soft text-accent-ink ring-1 ring-inset ring-line/60 ${dims}`}
    >
      <CategoryIcon category={category} className={icon} />
    </span>
  );
}

/** Connected status timeline shown to CRs and inside the drawer: Sent → Seen → In progress → Resolved */
export function StatusSteps({ status }: { status: IssueStatus }) {
  const steps: IssueStatus[] = ["sent", "seen", "in_progress", "resolved"];
  const current = steps.indexOf(status);
  return (
    <ol className="flex items-start" aria-label="Issue status progress">
      {steps.map((s, i) => {
        const done = i < current;
        const active = i === current;
        const filled = done || active;
        return (
          <li key={s} className="relative flex flex-1 flex-col items-center gap-1.5">
            {i > 0 && (
              <span
                aria-hidden
                className={`absolute top-2.5 right-1/2 h-0.5 w-full transition-colors ${
                  i <= current ? "bg-accent" : "bg-line"
                }`}
              />
            )}
            <span
              className={`relative z-10 grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold transition-all ${
                done
                  ? "bg-accent text-accent-fg"
                  : active
                    ? "bg-accent text-accent-fg ring-4 ring-accent-ring"
                    : "border border-line-strong bg-surface text-ink-subtle"
              }`}
            >
              {done ? <CheckIcon className="h-3 w-3" /> : i + 1}
            </span>
            <span
              className={`text-center text-[10px] leading-tight ${
                filled ? "font-semibold text-ink" : "text-ink-subtle"
              }`}
            >
              {STATUS_LABEL[s]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent-ink">{icon}</span>
      <p className="text-base font-semibold text-ink">{title}</p>
      {description && <p className="max-w-sm text-sm text-ink-subtle">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </Card>
  );
}

export function timeAgo(iso: string | null): string {
  if (!iso) return "—";
  const secs = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (secs < 60) return "just now";
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const inputClass =
  "w-full rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle/70 shadow-xs outline-none transition focus:border-accent focus:ring-4 focus:ring-accent-ring";

export const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-fg shadow-xs transition hover:bg-accent-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55";

export const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-4 py-2.5 text-sm font-semibold text-ink-muted shadow-xs transition hover:bg-surface-hover hover:text-ink active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55";
