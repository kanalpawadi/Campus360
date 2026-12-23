import { randomBytes } from "node:crypto";
import { json, requireAdmin, sha256 } from "@/lib/api-auth";
import { getAdminSupabase } from "@/lib/supabase/admin";

/** Register a desk device. Returns its secret token ONCE (only the hash is stored). */
export async function POST(request: Request) {
  if (!(await requireAdmin())) return json({ error: "Admins only" }, 403);
  const body = (await request.json().catch(() => null)) as { name?: string } | null;
  const name = body?.name?.trim() || "Principal desk";

  const token = `c360_${randomBytes(24).toString("hex")}`;
  const { data, error } = await getAdminSupabase()
    .from("devices")
    .insert({ name, token_hash: sha256(token) })
    .select("id, name")
    .single();
  if (error) return json({ error: error.message }, 400);
  return json({ ...data, token }, 201);
}

/** Remove a device (its token stops working immediately). */
export async function DELETE(request: Request) {
  if (!(await requireAdmin())) return json({ error: "Admins only" }, 403);
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return json({ error: "Missing id" }, 400);
  const { error } = await getAdminSupabase().from("devices").delete().eq("id", id);
  if (error) return json({ error: error.message }, 400);
  return json({ ok: true });
}
