"use client";

import Image from "next/image";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/app-shell";
import {
  BuildingIcon,
  CheckIcon,
  CopyIcon,
  CpuIcon,
  TrashIcon,
  UsersIcon,
} from "@/components/icons";
import { Card, Spinner, buttonClass, formatDateTime, inputClass } from "@/components/ui";
import { getSupabase } from "@/lib/supabase/client";
import { useProfile } from "@/lib/use-profile";
import type { ClassRow, Device, Profile, Role } from "@/lib/types";

type Tab = "users" | "classes" | "devices";

async function api(path: string, init: RequestInit) {
  const res = await fetch(path, { ...init, headers: { "Content-Type": "application/json" } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body;
}

const ROLE_BADGE: Record<Role, string> = {
  admin: "status-in_progress",
  principal: "status-seen",
  cr: "status-resolved",
};

export function AdminPanel() {
  const state = useProfile(["admin"]);
  const [tab, setTab] = useState<Tab>("users");
  const [users, setUsers] = useState<Profile[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const ready = state.status === "ready";

  const [version, setVersion] = useState(0);
  const load = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const supabase = getSupabase();
    Promise.all([
      supabase.from("profiles").select("id, full_name, email, role, class_id, classes(name)").order("role"),
      supabase.from("classes").select("id, name, department").order("name"),
      supabase.from("devices").select("id, name, last_seen_at, created_at").order("created_at"),
    ]).then(([u, c, d]) => {
      if (cancelled) return;
      setUsers((u.data ?? []) as unknown as Profile[]);
      setClasses((c.data ?? []) as ClassRow[]);
      setDevices((d.data ?? []) as Device[]);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, version]);

  if (state.status !== "ready") return <Spinner />;

  const tabs: { key: Tab; label: string; count: number; icon: React.ReactNode }[] = [
    { key: "users", label: "Users", count: users.length, icon: <UsersIcon className="h-4 w-4" /> },
    { key: "classes", label: "Classes", count: classes.length, icon: <BuildingIcon className="h-4 w-4" /> },
    { key: "devices", label: "Devices", count: devices.length, icon: <CpuIcon className="h-4 w-4" /> },
  ];

  return (
    <AppShell profile={state.profile}>
      <div className="space-y-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-accent-ink">Administration</p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Manage Campus 360</h1>
          <p className="mt-1 text-sm text-ink-subtle">
            Configure accounts, class sections, and Principal desk IoT devices.
          </p>
        </div>

        <div className="inline-flex w-full gap-1 rounded-2xl border border-line bg-surface-muted p-1 sm:w-fit">
          {tabs.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition sm:flex-none ${
                  active ? "bg-surface text-ink shadow-xs" : "text-ink-subtle hover:text-ink"
                }`}
              >
                {t.icon}
                {t.label}
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[11px] font-bold tabular-nums ${
                    active ? "bg-accent-soft text-accent-ink" : "bg-surface text-ink-subtle"
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {tab === "users" && <UsersTab users={users} classes={classes} me={state.profile.id} onChange={load} />}
        {tab === "classes" && <ClassesTab classes={classes} onChange={load} />}
        {tab === "devices" && <DevicesTab devices={devices} onChange={load} />}
      </div>
    </AppShell>
  );
}

function Message({ error, ok }: { error: string | null; ok?: string | null }) {
  if (error) return <p className="alert-error rounded-xl px-3.5 py-2.5 text-sm font-medium">{error}</p>;
  if (ok) return <p className="alert-success rounded-xl px-3.5 py-2.5 text-sm font-medium">{ok}</p>;
  return null;
}

// ---------------------------------------------------------------- Users
function UsersTab({
  users,
  classes,
  me,
  onChange,
}: {
  users: Profile[];
  classes: ClassRow[];
  me: string;
  onChange: () => void;
}) {
  const [form, setForm] = useState({ full_name: "", email: "", password: "", role: "cr" as Role, class_id: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      await api("/api/admin/users", { method: "POST", body: JSON.stringify(form) });
      setOk(`Account created for ${form.email}. Share the email and password with them.`);
      setForm({ full_name: "", email: "", password: "", role: form.role, class_id: "" });
      onChange();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  async function updateUser(id: string, patch: Partial<Pick<Profile, "role" | "class_id">>) {
    setError(null);
    const { error: err } = await getSupabase().from("profiles").update(patch).eq("id", id);
    if (err) setError(err.message);
    onChange();
  }

  async function remove(u: Profile) {
    if (!confirm(`Delete ${u.full_name || u.email}? This cannot be undone.`)) return;
    try {
      await api(`/api/admin/users?id=${u.id}`, { method: "DELETE" });
      onChange();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
      <Card>
        <h2 className="mb-1 text-base font-bold text-ink">Create account</h2>
        <p className="mb-4 text-xs text-ink-subtle">Self sign-up is disabled; all accounts are provisioned here.</p>
        <form onSubmit={create} className="space-y-3">
          <input
            required
            placeholder="Full name"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className={inputClass}
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className={inputClass}
          />
          <input
            required
            minLength={8}
            placeholder="Password (min 8 chars)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className={inputClass}
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
            className={inputClass}
          >
            <option value="cr">Class Representative</option>
            <option value="principal">Principal</option>
            <option value="admin">Admin</option>
          </select>
          {form.role === "cr" && (
            <select
              required
              value={form.class_id}
              onChange={(e) => setForm({ ...form, class_id: e.target.value })}
              className={inputClass}
            >
              <option value="">Select class…</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <Message error={error} ok={ok} />
          <button disabled={busy} className={`${buttonClass} w-full`}>
            {busy ? "Creating…" : "Create account"}
          </button>
        </form>
      </Card>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[580px] text-sm">
          <thead className="border-b border-line bg-surface-muted text-left text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Class</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => (
              <tr key={u.id} className="transition hover:bg-surface-hover">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent-ink">
                      {(u.full_name || u.email || "U").slice(0, 1).toUpperCase()}
                    </span>
                    <div>
                      <p className="font-semibold text-ink">{u.full_name || "—"}</p>
                      <p className="text-xs text-ink-subtle">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${ROLE_BADGE[u.role]}`}>
                      {u.role}
                    </span>
                    {u.id !== me && (
                      <select
                        value={u.role}
                        aria-label={`Change role for ${u.full_name || u.email}`}
                        onChange={(e) => updateUser(u.id, { role: e.target.value as Role })}
                        className="rounded-lg border border-line-strong bg-surface px-2 py-1 text-xs text-ink outline-none focus:border-accent"
                      >
                        <option value="cr">CR</option>
                        <option value="principal">Principal</option>
                        <option value="admin">Admin</option>
                      </select>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  {u.role === "cr" ? (
                    <select
                      value={u.class_id ?? ""}
                      onChange={(e) => updateUser(u.id, { class_id: e.target.value || null })}
                      className="rounded-lg border border-line-strong bg-surface px-2 py-1 text-xs text-ink outline-none focus:border-accent"
                    >
                      <option value="">—</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-ink-subtle">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {u.id !== me && (
                    <button
                      onClick={() => remove(u)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition hover:bg-surface-muted"
                      style={{ color: "var(--tone-red-solid)" }}
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- Classes
function ClassesTab({ classes, onChange }: { classes: ClassRow[]; onChange: () => void }) {
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function add(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const { error: err } = await getSupabase()
      .from("classes")
      .insert({ name: name.trim().toUpperCase(), department: department.trim() || null });
    if (err) return setError(err.message);
    setName("");
    setDepartment("");
    onChange();
  }

  async function remove(c: ClassRow) {
    if (!confirm(`Delete class ${c.name}? All its issues will be deleted too.`)) return;
    const { error: err } = await getSupabase().from("classes").delete().eq("id", c.id);
    if (err) setError(err.message);
    onChange();
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
      <Card>
        <h2 className="mb-1 text-base font-bold text-ink">Add class</h2>
        <p className="mb-4 text-xs text-ink-subtle">Each class can have a CR account linked to it.</p>
        <form onSubmit={add} className="space-y-3">
          <input
            required
            placeholder="Class name, e.g. TY-CSE-B"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
          <input
            placeholder="Department (optional)"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className={inputClass}
          />
          <Message error={error} />
          <button className={`${buttonClass} w-full`}>Add class</button>
        </form>
      </Card>
      <Card className="p-0">
        <ul className="divide-y divide-line">
          {classes.map((c) => (
            <li key={c.id} className="flex items-center justify-between px-4 py-3 text-sm transition hover:bg-surface-hover">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent-soft text-accent-ink">
                  <BuildingIcon className="h-4 w-4" />
                </span>
                <div>
                  <span className="font-bold text-ink">{c.name}</span>
                  {c.department && <span className="ml-2 text-xs text-ink-subtle">{c.department}</span>}
                </div>
              </div>
              <button
                onClick={() => remove(c)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition hover:bg-surface-muted"
                style={{ color: "var(--tone-red-solid)" }}
              >
                <TrashIcon className="h-3.5 w-3.5" />
                Delete
              </button>
            </li>
          ))}
          {classes.length === 0 && <li className="px-4 py-8 text-center text-sm text-ink-subtle">No classes yet.</li>}
        </ul>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- Devices
function DevicesTab({ devices, onChange }: { devices: Device[]; onChange: () => void }) {
  const [name, setName] = useState("Principal desk");
  const [token, setToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCopied(false);
    try {
      const res = await api("/api/admin/devices", { method: "POST", body: JSON.stringify({ name }) });
      setToken(res.token);
      onChange();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove(d: Device) {
    if (!confirm(`Remove device "${d.name}"? Its token will stop working.`)) return;
    try {
      await api(`/api/admin/devices?id=${d.id}`, { method: "DELETE" });
      onChange();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function copyToken() {
    if (!token) return;
    await navigator.clipboard.writeText(token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
      <Card className="space-y-4">
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-line">
          <Image
            src="/images/desk-device.jpg"
            alt="ESP32 Principal desk alert device"
            fill
            sizes="380px"
            className="object-cover"
          />
        </div>
        <div>
          <h2 className="text-base font-bold text-ink">Register desk device</h2>
          <p className="mt-0.5 text-xs text-ink-subtle">
            Generates a secret token to paste into the ESP32 firmware (<code className="font-mono">config.h</code>).
          </p>
        </div>
        <form onSubmit={add} className="space-y-3">
          <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          <Message error={error} />
          <button className={`${buttonClass} w-full`}>
            <CpuIcon className="h-4 w-4" />
            Register device
          </button>
        </form>
        {token && (
          <div className="alert-warning space-y-2.5 rounded-2xl p-3.5">
            <p className="text-xs font-bold">Copy this token now. It is shown only once.</p>
            <code className="block break-all rounded-xl border border-line bg-surface p-2.5 font-mono text-xs text-ink">
              {token}
            </code>
            <button onClick={copyToken} className="inline-flex items-center gap-1.5 text-xs font-bold underline">
              {copied ? <CheckIcon className="h-3.5 w-3.5" /> : <CopyIcon className="h-3.5 w-3.5" />}
              {copied ? "Copied!" : "Copy token"}
            </button>
          </div>
        )}
      </Card>

      <Card className="p-0">
        <ul className="divide-y divide-line">
          {devices.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm transition hover:bg-surface-hover">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent-soft text-accent-ink">
                  <CpuIcon className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-bold text-ink">{d.name}</p>
                  <p className="text-xs text-ink-subtle">Last seen {formatDateTime(d.last_seen_at)}</p>
                </div>
              </div>
              <button
                onClick={() => remove(d)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition hover:bg-surface-muted"
                style={{ color: "var(--tone-red-solid)" }}
              >
                <TrashIcon className="h-3.5 w-3.5" />
                Remove
              </button>
            </li>
          ))}
          {devices.length === 0 && (
            <li className="px-4 py-10 text-center text-sm text-ink-subtle">No desk devices registered yet.</li>
          )}
        </ul>
      </Card>
    </div>
  );
}
