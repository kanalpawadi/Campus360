"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/app-shell";
import {
  AlertTriangleIcon,
  BellIcon,
  CheckCircleIcon,
  ClockIcon,
  CpuIcon,
  InboxIcon,
  MapPinIcon,
  SearchIcon,
  XIcon,
} from "@/components/icons";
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
  inputClass,
  secondaryButtonClass,
  timeAgo,
} from "@/components/ui";
import { getSupabase } from "@/lib/supabase/client";
import { useIssues } from "@/lib/use-issues";
import { useProfile } from "@/lib/use-profile";
import {
  CATEGORY_LABEL,
  STATUS_LABEL,
  type Device,
  type Issue,
  type IssueCategory,
  type IssueStatus,
} from "@/lib/types";

type Filter = "open" | IssueStatus | "all";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "open", label: "Open" },
  { key: "sent", label: "New" },
  { key: "seen", label: "Seen" },
  { key: "in_progress", label: "In progress" },
  { key: "resolved", label: "Resolved" },
  { key: "all", label: "All" },
];

const DEVICE_ONLINE_MS = 90_000;

function beep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    /* audio not allowed yet */
  }
}

export function Dashboard() {
  const state = useProfile(["principal", "admin"]);
  const ready = state.status === "ready";
  const { issues, loading, error, reload } = useIssues(ready, 500);
  const [filter, setFilter] = useState<Filter>("open");
  const [category, setCategory] = useState<IssueCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [now, setNow] = useState(0);

  const lastNewCount = useRef<number | null>(null);
  const newCount = issues.filter((i) => i.status === "sent").length;
  useEffect(() => {
    if (loading) return;
    if (lastNewCount.current !== null && newCount > lastNewCount.current) beep();
    lastNewCount.current = newCount;
  }, [newCount, loading]);

  useEffect(() => {
    if (!ready) return;
    const load = async () => {
      const { data } = await getSupabase().from("devices").select("id, name, last_seen_at, created_at");
      setDevices((data ?? []) as Device[]);
      setNow(Date.now());
    };
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [ready]);

  const counts = useMemo<Record<Filter, number>>(() => {
    return {
      open: issues.filter((i) => i.status !== "resolved").length,
      sent: issues.filter((i) => i.status === "sent").length,
      seen: issues.filter((i) => i.status === "seen").length,
      in_progress: issues.filter((i) => i.status === "in_progress").length,
      resolved: issues.filter((i) => i.status === "resolved").length,
      all: issues.length,
    };
  }, [issues]);

  const stats = useMemo(() => {
    if (!ready) return { newCount: 0, urgentOpen: 0, inProgress: 0, resolvedToday: 0 };
    const today = new Date().toDateString();
    return {
      newCount: issues.filter((i) => i.status === "sent").length,
      urgentOpen: issues.filter((i) => i.priority === "urgent" && i.status !== "resolved").length,
      inProgress: issues.filter((i) => i.status === "in_progress" || i.status === "seen").length,
      resolvedToday: issues.filter((i) => i.resolved_at && new Date(i.resolved_at).toDateString() === today).length,
    };
  }, [issues, ready]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return issues
      .filter((i) => {
        if (filter === "open") return i.status !== "resolved";
        if (filter === "all") return true;
        return i.status === filter;
      })
      .filter((i) => category === "all" || i.category === category)
      .filter(
        (i) =>
          !q ||
          i.description.toLowerCase().includes(q) ||
          i.location.toLowerCase().includes(q) ||
          (i.classes?.name ?? "").toLowerCase().includes(q),
      )
      .sort((a, b) => {
        const ua = a.priority === "urgent" && a.status !== "resolved" ? 1 : 0;
        const ub = b.priority === "urgent" && b.status !== "resolved" ? 1 : 0;
        if (ua !== ub) return ub - ua;
        return b.created_at.localeCompare(a.created_at);
      });
  }, [issues, filter, category, search]);

  const selected = issues.find((i) => i.id === selectedId) ?? null;

  if (state.status !== "ready") return <Spinner />;

  return (
    <AppShell profile={state.profile}>
      <div className="space-y-6">
        {/* Heading & Device Health */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-accent-ink">Principal Desk</p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Campus issues</h1>
            <p className="mt-1 flex items-center gap-2 text-sm text-ink-subtle">
              <span
                className="h-2 w-2 animate-pulse rounded-full"
                style={{ background: "var(--tone-emerald-solid)" }}
              />
              Live feed · audio alert enabled for new reports
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {devices.length === 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-3 py-1.5 text-xs font-medium text-ink-subtle">
                <CpuIcon className="h-3.5 w-3.5" />
                No desk device registered
              </span>
            ) : (
              devices.map((d) => {
                const online = d.last_seen_at && now - new Date(d.last_seen_at).getTime() < DEVICE_ONLINE_MS;
                return (
                  <span
                    key={d.id}
                    title={`Last seen ${formatDateTime(d.last_seen_at)}`}
                    className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
                      online ? "alert-success" : "alert-error"
                    }`}
                  >
                    <CpuIcon className="h-3.5 w-3.5" />
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: online ? "var(--tone-emerald-solid)" : "var(--tone-red-solid)" }}
                    />
                    {d.name}: {online ? "online" : "offline"}
                  </span>
                );
              })
            )}
          </div>
        </div>

        {/* KPI Cards (click to filter) */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat
            label="New (not seen)"
            value={stats.newCount}
            tone="amber"
            icon={<BellIcon className="h-4 w-4" />}
            active={filter === "sent"}
            onClick={() => setFilter("sent")}
          />
          <Stat
            label="Urgent open"
            value={stats.urgentOpen}
            tone="red"
            icon={<AlertTriangleIcon className="h-4 w-4" />}
            active={filter === "open"}
            onClick={() => setFilter("open")}
          />
          <Stat
            label="Seen / in progress"
            value={stats.inProgress}
            tone="violet"
            icon={<ClockIcon className="h-4 w-4" />}
            active={filter === "in_progress"}
            onClick={() => setFilter("in_progress")}
          />
          <Stat
            label="Resolved today"
            value={stats.resolvedToday}
            tone="emerald"
            icon={<CheckCircleIcon className="h-4 w-4" />}
            active={filter === "resolved"}
            onClick={() => setFilter("resolved")}
          />
        </div>

        {/* Filters */}
        <Card className="space-y-3 p-3.5 sm:p-4">
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => {
              const active = filter === f.key;
              return (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-accent text-accent-fg shadow-xs"
                      : "bg-surface-muted/70 text-ink-muted hover:bg-surface-muted hover:text-ink"
                  }`}
                >
                  {f.label}
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[11px] font-bold tabular-nums ${
                      active ? "bg-white/20 text-accent-fg" : "bg-surface text-ink-subtle"
                    }`}
                  >
                    {counts[f.key]}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-[1fr_220px]">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
              <input
                placeholder="Search class, room or description…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`${inputClass} pl-10 pr-9`}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-subtle hover:bg-surface-muted hover:text-ink"
                >
                  <XIcon className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as IssueCategory | "all")}
              className={inputClass}
            >
              <option value="all">All categories</option>
              {(Object.keys(CATEGORY_LABEL) as IssueCategory[]).map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </select>
          </div>
        </Card>

        {error && <p className="alert-error rounded-xl px-3.5 py-2.5 text-sm font-medium">{error}</p>}

        {loading ? (
          <Spinner label="Loading issues…" />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<InboxIcon className="h-6 w-6" />}
            title="All clear here"
            description="No issues match your current filter and search criteria."
            action={
              filter !== "all" || search || category !== "all" ? (
                <button
                  onClick={() => {
                    setFilter("all");
                    setCategory("all");
                    setSearch("");
                  }}
                  className={secondaryButtonClass}
                >
                  Reset filters
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="campus-surface overflow-hidden rounded-2xl p-0">
            <ul className="divide-y divide-line">
              {visible.map((issue) => {
                const isUrgentOpen = issue.priority === "urgent" && issue.status !== "resolved";
                const isNew = issue.status === "sent";
                return (
                  <li key={issue.id}>
                    <button
                      onClick={() => setSelectedId(issue.id)}
                      style={{
                        background: isNew ? "var(--tone-amber-row)" : undefined,
                        borderLeft: isUrgentOpen
                          ? "4px solid var(--tone-red-solid)"
                          : isNew
                            ? "4px solid var(--tone-amber-solid)"
                            : "4px solid transparent",
                      }}
                      className="flex w-full flex-col gap-2.5 px-4 py-3.5 text-left transition hover:bg-surface-hover sm:flex-row sm:items-center sm:gap-4"
                    >
                      <div className="flex items-center gap-3 sm:w-40 sm:shrink-0">
                        <CategoryTile category={issue.category} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-bold text-ink">{issue.classes?.name ?? "—"}</p>
                          <p className="text-xs text-ink-subtle">{timeAgo(issue.created_at)}</p>
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <CategoryTag category={issue.category} />
                          <span className="inline-flex items-center gap-1 text-xs text-ink-subtle">
                            <MapPinIcon className="h-3 w-3" />
                            {issue.location}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-sm font-medium text-ink">{issue.description}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <PriorityBadge priority={issue.priority} />
                        <StatusBadge status={issue.status} />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {selected && (
        <IssueDrawer
          key={`${selected.id}:${selected.remark ?? ""}`}
          issue={selected}
          onClose={() => setSelectedId(null)}
          onChanged={reload}
        />
      )}
    </AppShell>
  );
}

function Stat({
  label,
  value,
  tone,
  icon,
  active,
  onClick,
}: {
  label: string;
  value: number;
  tone: "amber" | "red" | "violet" | "emerald";
  icon: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
}) {
  const palette = {
    amber: { bg: "var(--tone-amber-bg)", ink: "var(--tone-amber-ink)", solid: "var(--tone-amber-solid)" },
    red: { bg: "var(--tone-red-bg)", ink: "var(--tone-red-ink)", solid: "var(--tone-red-solid)" },
    violet: { bg: "var(--tone-violet-bg)", ink: "var(--tone-violet-ink)", solid: "var(--tone-violet-solid)" },
    emerald: { bg: "var(--tone-emerald-bg)", ink: "var(--tone-emerald-ink)", solid: "var(--tone-emerald-solid)" },
  }[tone];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`campus-surface group rounded-2xl p-4 text-left transition hover:-translate-y-0.5 hover:border-line-strong ${
        active ? "ring-2 ring-accent-ring" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">{label}</p>
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-xl"
          style={{ background: palette.bg, color: palette.ink }}
        >
          {icon}
        </span>
      </div>
      <p className="mt-2 text-3xl font-extrabold tabular-nums" style={{ color: palette.solid }}>
        {value}
      </p>
    </button>
  );
}

function IssueDrawer({ issue, onClose, onChanged }: { issue: Issue; onClose: () => void; onChanged: () => void }) {
  const [remark, setRemark] = useState(issue.remark ?? "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function update(patch: Partial<Pick<Issue, "status" | "remark">>, showSaved = false) {
    setBusy(true);
    setError(null);
    setSaved(false);
    const { error: err } = await getSupabase().from("issues").update(patch).eq("id", issue.id);
    setBusy(false);
    if (err) setError(err.message);
    else {
      if (showSaved) setSaved(true);
      onChanged();
    }
  }

  const nextSteps: { status: IssueStatus; label: string }[] = [
    { status: "seen", label: "Mark seen" },
    { status: "in_progress", label: "In progress" },
    { status: "resolved", label: "Resolved" },
  ];

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-slate-950/45 backdrop-blur-xs" onClick={onClose}>
      <aside
        className="animate-drawer h-full w-full max-w-md overflow-y-auto border-l border-line bg-surface p-6 text-ink shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <CategoryTile category={issue.category} />
            <div>
              <p className="text-xl font-extrabold tracking-tight text-ink">{issue.classes?.name}</p>
              <p className="inline-flex items-center gap-1 text-sm text-ink-subtle">
                <MapPinIcon className="h-3.5 w-3.5" />
                {issue.location}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-ink-subtle transition hover:bg-surface-muted hover:text-ink"
            aria-label="Close"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <CategoryTag category={issue.category} />
          <PriorityBadge priority={issue.priority} />
          <StatusBadge status={issue.status} />
        </div>

        <div className="mt-5">
          <StatusSteps status={issue.status} />
        </div>

        <div className="mt-5 rounded-2xl border border-line bg-surface-muted/60 p-4">
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{issue.description}</p>
        </div>

        {issue.photo_url && (
          <a
            href={issue.photo_url}
            target="_blank"
            rel="noreferrer"
            className="mt-4 block overflow-hidden rounded-2xl border border-line"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={issue.photo_url}
              alt="Issue photo"
              className="max-h-72 w-full object-cover transition hover:scale-[1.02]"
            />
          </a>
        )}

        <dl className="mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-line bg-surface-muted p-3.5 text-xs">
          <div>
            <dt className="text-ink-subtle">Reported</dt>
            <dd className="mt-0.5 font-semibold text-ink">{formatDateTime(issue.created_at)}</dd>
          </div>
          <div>
            <dt className="text-ink-subtle">Seen</dt>
            <dd className="mt-0.5 font-semibold text-ink">{formatDateTime(issue.seen_at)}</dd>
          </div>
          <div>
            <dt className="text-ink-subtle">Resolved</dt>
            <dd className="mt-0.5 font-semibold text-ink">{formatDateTime(issue.resolved_at)}</dd>
          </div>
        </dl>

        <div className="mt-6 space-y-2">
          <p className="text-sm font-semibold text-ink">Update status</p>
          <div className="grid grid-cols-3 gap-2">
            {nextSteps.map((s) => (
              <button
                key={s.status}
                disabled={busy || issue.status === s.status}
                onClick={() => update({ status: s.status })}
                className={issue.status === s.status ? `${buttonClass} px-2 text-xs` : `${secondaryButtonClass} px-2 text-xs`}
              >
                {issue.status === s.status ? STATUS_LABEL[s.status] : s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 space-y-2.5">
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-ink">Note to the CR</span>
            <textarea
              rows={3}
              maxLength={300}
              value={remark}
              onChange={(e) => {
                setRemark(e.target.value);
                setSaved(false);
              }}
              placeholder="e.g. Electrician will visit at 2 PM"
              className={inputClass}
            />
          </label>
          <button
            disabled={busy || remark === (issue.remark ?? "")}
            onClick={() => update({ remark: remark.trim() || null }, true)}
            className={`${buttonClass} w-full`}
          >
            {saved ? "Note saved" : "Save note"}
          </button>
          {saved && <p className="text-center text-xs font-semibold" style={{ color: "var(--tone-emerald-ink)" }}>CR can see this note live.</p>}
        </div>

        {error && <p className="alert-error mt-4 rounded-xl px-3.5 py-2.5 text-sm font-medium">{error}</p>}
      </aside>
    </div>
  );
}
