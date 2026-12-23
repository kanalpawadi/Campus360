import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { getServerSupabase } from "./supabase/server";
import { getAdminSupabase } from "./supabase/admin";

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

/** Returns the signed-in admin's user id, or null if the caller is not an admin. */
export async function requireAdmin(): Promise<string | null> {
  const supabase = await getServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).single();
  return profile?.role === "admin" ? data.user.id : null;
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/**
 * Authenticates an ESP32 by its "Authorization: Bearer <device token>" header.
 * Updates the device's last_seen_at (heartbeat). Returns the device id or null.
 */
export async function authenticateDevice(request: Request): Promise<string | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (token.length < 20) return null;

  const admin = getAdminSupabase();
  const { data } = await admin.from("devices").select("id").eq("token_hash", sha256(token)).maybeSingle();
  if (!data) return null;
  await admin.from("devices").update({ last_seen_at: new Date().toISOString() }).eq("id", data.id);
  return data.id as string;
}
