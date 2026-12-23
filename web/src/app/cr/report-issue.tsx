"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AppShell } from "@/components/app-shell";
import {
  AlertTriangleIcon,
  CategoryIcon,
  CheckCircleIcon,
  MapPinIcon,
  SendIcon,
  UploadIcon,
  XIcon,
} from "@/components/icons";
import { Card, Spinner, buttonClass, inputClass } from "@/components/ui";
import { getSupabase } from "@/lib/supabase/client";
import { useProfile } from "@/lib/use-profile";
import { CATEGORY_LABEL, type IssueCategory, type IssuePriority } from "@/lib/types";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export function ReportIssue() {
  const state = useProfile(["cr"]);
  const [category, setCategory] = useState<IssueCategory>("electrical");
  const [location, setLocation] = useState("");
  const [priority, setPriority] = useState<IssuePriority>("normal");
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const previewUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  if (state.status !== "ready") return <Spinner />;
  const { profile } = state;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profile.class_id) {
      setError("Your account is not linked to a class. Ask the admin to assign one.");
      return;
    }
    if (photo && photo.size > MAX_PHOTO_BYTES) {
      setError("Photo is larger than 5 MB.");
      return;
    }
    setBusy(true);
    setError(null);
    const supabase = getSupabase();

    let photoUrl: string | null = null;
    if (photo) {
      const ext = photo.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${profile.id}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("issue-photos").upload(path, photo, {
        contentType: photo.type,
      });
      if (upErr) {
        setError(`Photo upload failed: ${upErr.message}`);
        setBusy(false);
        return;
      }
      photoUrl = supabase.storage.from("issue-photos").getPublicUrl(path).data.publicUrl;
    }

    const { error: insErr } = await supabase.from("issues").insert({
      class_id: profile.class_id,
      created_by: profile.id,
      category,
      location: location.trim(),
      priority,
      description: description.trim(),
      photo_url: photoUrl,
    });
    setBusy(false);
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setSent(true);
    setLocation("");
    setDescription("");
    setPhoto(null);
    setPriority("normal");
  }

  return (
    <AppShell profile={profile}>
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-accent-ink">New dispatch</p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Report an issue</h1>
            <p className="mt-1 text-sm text-ink-subtle">
              Goes straight to the Principal&apos;s desk device for{" "}
              <span className="font-semibold text-ink">{profile.classes?.name ?? "your class"}</span>.
            </p>
          </div>
          <Link
            href="/cr/issues"
            className="text-sm font-semibold text-accent-ink hover:underline"
          >
            View my reports →
          </Link>
        </div>

        {sent && (
          <div className="alert-success animate-fade-up flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-sm">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircleIcon className="h-5 w-5 shrink-0" />
              Issue sent to the Principal. You&apos;ll see status updates live.
            </span>
            <Link href="/cr/issues" className="font-bold underline">
              Track it now
            </Link>
          </div>
        )}

        <Card className="p-6 sm:p-7">
          <form onSubmit={onSubmit} className="space-y-6">
            <fieldset>
              <legend className="mb-2.5 text-sm font-semibold text-ink">What kind of problem?</legend>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {(Object.keys(CATEGORY_LABEL) as IssueCategory[]).map((c) => {
                  const active = category === c;
                  return (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setCategory(c)}
                      aria-pressed={active}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-3 text-left text-sm transition ${
                        active
                          ? "border-accent bg-accent-soft font-semibold text-accent-ink ring-2 ring-accent-ring"
                          : "border-line bg-surface text-ink-muted hover:border-line-strong hover:bg-surface-hover hover:text-ink"
                      }`}
                    >
                      <span
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                          active ? "bg-accent text-accent-fg" : "bg-surface-muted text-ink-subtle"
                        }`}
                      >
                        <CategoryIcon category={c} className="h-4 w-4" />
                      </span>
                      <span className="leading-tight">{CATEGORY_LABEL[c]}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-ink">Where? (room / lab)</span>
              <div className="relative">
                <MapPinIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                <input
                  required
                  maxLength={60}
                  placeholder="e.g. Room 204, Computer Lab 2"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className={`${inputClass} pl-10`}
                />
              </div>
            </label>

            <fieldset>
              <legend className="mb-2.5 text-sm font-semibold text-ink">Priority</legend>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPriority("normal")}
                  aria-pressed={priority === "normal"}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm transition ${
                    priority === "normal"
                      ? "border-accent bg-accent-soft font-semibold text-accent-ink ring-2 ring-accent-ring"
                      : "border-line bg-surface text-ink-muted hover:border-line-strong"
                  }`}
                >
                  Normal
                </button>
                <button
                  type="button"
                  onClick={() => setPriority("urgent")}
                  aria-pressed={priority === "urgent"}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                    priority === "urgent"
                      ? "alert-error border-transparent ring-2"
                      : "border-line bg-surface text-ink-muted hover:border-line-strong"
                  }`}
                >
                  <AlertTriangleIcon className="h-4 w-4" />
                  Urgent (safety risk)
                </button>
              </div>
            </fieldset>

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-ink">Describe the problem</span>
              <textarea
                required
                minLength={3}
                maxLength={500}
                rows={4}
                placeholder="e.g. Fan switch is sparking, smell of burning near the front desk"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={inputClass}
              />
              <div className="flex items-center justify-between gap-3">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{ width: `${Math.min(100, (description.length / 500) * 100)}%` }}
                  />
                </div>
                <span className="font-mono text-xs text-ink-subtle">{description.length}/500</span>
              </div>
            </label>

            <div className="space-y-1.5">
              <span className="block text-sm font-semibold text-ink">Photo (optional, max 5 MB)</span>
              {previewUrl && photo ? (
                <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-muted p-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Selected preview"
                    className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-line"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{photo.name}</p>
                    <p className="text-xs text-ink-subtle">{(photo.size / 1024 / 1024).toFixed(2)} MB</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPhoto(null)}
                    aria-label="Remove photo"
                    className="rounded-lg p-1.5 text-ink-subtle transition hover:bg-surface hover:text-ink"
                  >
                    <XIcon className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line-strong bg-surface-hover px-4 py-6 text-center transition hover:border-accent hover:bg-accent-soft/40">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent-ink">
                    <UploadIcon className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-semibold text-ink">Tap to attach or take a photo</span>
                  <span className="text-xs text-ink-subtle">JPG, PNG, or WebP up to 5 MB</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
                    className="sr-only"
                  />
                </label>
              )}
            </div>

            {error && <p className="alert-error rounded-xl px-3.5 py-2.5 text-sm font-medium">{error}</p>}

            <button type="submit" disabled={busy} className={`${buttonClass} shadow-accent-pop w-full py-3.5 text-base`}>
              <SendIcon className="h-4 w-4" />
              {busy ? "Sending to Principal…" : "Send to Principal"}
            </button>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
