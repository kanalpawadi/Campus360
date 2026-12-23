"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabase } from "./supabase/client";
import { HOME_FOR_ROLE, type Profile, type Role } from "./types";

type State =
  | { status: "loading" }
  | { status: "ready"; profile: Profile; email: string };

/**
 * Loads the signed-in user's profile and enforces the allowed roles for a page.
 * Wrong role → redirected to that role's home. Signed out → /login.
 */
export function useProfile(allowed: Role[]): State {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "loading" });
  const allowedKey = allowed.join(",");

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabase();

    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        router.replace("/login");
        return;
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("id, full_name, role, class_id, classes(name)")
        .eq("id", auth.user.id)
        .single<Profile>();

      if (cancelled) return;
      if (!profile) {
        await supabase.auth.signOut();
        router.replace("/login?error=no-profile");
        return;
      }
      if (!allowedKey.split(",").includes(profile.role)) {
        router.replace(HOME_FOR_ROLE[profile.role]);
        return;
      }
      setState({ status: "ready", profile, email: auth.user.email ?? "" });
    })();

    return () => {
      cancelled = true;
    };
  }, [router, allowedKey]);

  return state;
}
