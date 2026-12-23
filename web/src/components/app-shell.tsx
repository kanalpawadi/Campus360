"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { getSupabase } from "@/lib/supabase/client";
import type { Profile, Role } from "@/lib/types";
import {
  BrandMark,
  ChartBarIcon,
  LayoutGridIcon,
  ListIcon,
  LogOutIcon,
  SendIcon,
  ShieldIcon,
} from "./icons";
import { ThemeSwitcher } from "./theme-provider";

const NAV: Record<Role, { href: string; label: string; icon: ReactNode }[]> = {
  cr: [
    { href: "/cr", label: "Report issue", icon: <SendIcon className="h-4 w-4" /> },
    { href: "/cr/issues", label: "My class issues", icon: <ListIcon className="h-4 w-4" /> },
  ],
  principal: [
    { href: "/principal", label: "Dashboard", icon: <LayoutGridIcon className="h-4 w-4" /> },
    { href: "/principal/reports", label: "Reports", icon: <ChartBarIcon className="h-4 w-4" /> },
  ],
  admin: [
    { href: "/admin", label: "Manage", icon: <ShieldIcon className="h-4 w-4" /> },
    { href: "/principal", label: "Dashboard", icon: <LayoutGridIcon className="h-4 w-4" /> },
    { href: "/principal/reports", label: "Reports", icon: <ChartBarIcon className="h-4 w-4" /> },
  ],
};

const ROLE_LABEL: Record<Role, string> = {
  cr: "Class Representative",
  principal: "Principal",
  admin: "Admin",
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppShell({ profile, children }: { profile: Profile; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await getSupabase().auth.signOut();
    router.replace("/login");
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header
        className="sticky top-0 z-20 border-b border-line backdrop-blur-xl"
        style={{ background: "var(--header-bg)" }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="group flex items-center gap-2.5">
            <BrandMark />
            <div className="hidden leading-tight sm:block">
              <p className="text-base font-bold tracking-tight text-ink group-hover:text-accent-ink">Campus 360</p>
              <p className="text-[11px] font-medium text-ink-subtle">Smart issue dispatch</p>
            </div>
          </Link>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <ThemeSwitcher />

            <div className="hidden h-6 w-px bg-line sm:block" aria-hidden />

            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent-ink ring-1 ring-inset ring-line">
                {initials(profile.full_name || "User")}
              </span>
              <div className="hidden text-left leading-tight md:block">
                <p className="text-sm font-semibold text-ink">{profile.full_name || "User"}</p>
                <p className="text-xs text-ink-subtle">
                  {ROLE_LABEL[profile.role]}
                  {profile.classes?.name ? ` · ${profile.classes.name}` : ""}
                </p>
              </div>
            </div>

            <button
              onClick={signOut}
              title="Sign out"
              aria-label="Sign out"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-muted transition hover:border-line-strong hover:bg-surface-hover hover:text-ink"
            >
              <LogOutIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2" aria-label="Primary navigation">
          {NAV[profile.role].map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? "bg-accent-soft text-accent-ink shadow-xs ring-1 ring-inset ring-line/60"
                    : "text-ink-subtle hover:bg-surface-muted hover:text-ink"
                }`}
              >
                {item.icon}
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}
