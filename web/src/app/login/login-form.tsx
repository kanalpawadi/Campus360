"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRightIcon, BrandMark, EyeIcon, EyeOffIcon, ShieldIcon } from "@/components/icons";
import { ThemeSwitcher } from "@/components/theme-provider";
import { buttonClass, inputClass } from "@/components/ui";
import { getSupabase } from "@/lib/supabase/client";
import { HOME_FOR_ROLE, type Role } from "@/lib/types";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = getSupabase();
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError || !data.user) {
      setError(signInError?.message ?? "Could not sign in");
      setBusy(false);
      return;
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .single<{ role: Role }>();
    if (!profile) {
      await supabase.auth.signOut();
      setError("Your account has no profile yet. Ask the admin to set it up.");
      setBusy(false);
      return;
    }
    router.replace(HOME_FOR_ROLE[profile.role]);
    router.refresh();
  }

  return (
    <div className="w-full max-w-sm space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandMark size="lg" />
          <div className="leading-tight">
            <span className="block text-xl font-bold tracking-tight text-ink">Campus 360</span>
            <span className="block text-xs font-medium text-ink-subtle">Smart issue dispatch</span>
          </div>
        </Link>
        <ThemeSwitcher compact />
      </div>

      <form onSubmit={onSubmit} className="campus-surface space-y-5 rounded-3xl p-6 sm:p-7">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">Welcome back</h1>
          <p className="mt-1 text-sm text-ink-subtle">Sign in with the account assigned by your campus admin.</p>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-ink-muted">Email address</span>
          <input
            type="email"
            required
            autoComplete="email"
            placeholder="name@campus.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-medium text-ink-muted">Password</span>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${inputClass} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-ink-subtle transition hover:bg-surface-muted hover:text-ink"
            >
              {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
            </button>
          </div>
        </label>

        {error && <p className="alert-error rounded-xl px-3.5 py-2.5 text-sm font-medium">{error}</p>}

        <button type="submit" disabled={busy} className={`${buttonClass} shadow-accent-pop w-full py-3`}>
          {busy ? "Signing in…" : "Sign in"}
          {!busy && <ArrowRightIcon className="h-4 w-4" />}
        </button>

        <p className="flex items-center justify-center gap-1.5 pt-1 text-xs text-ink-subtle">
          <ShieldIcon className="h-3.5 w-3.5 text-accent" />
          Role-protected access · CR, Principal &amp; Admin
        </p>
      </form>

      <p className="text-center text-xs text-ink-subtle">
        <Link href="/" className="font-medium text-ink-muted hover:text-accent-ink hover:underline">
          ← Back to home
        </Link>
      </p>
    </div>
  );
}
