import { json, requireAdmin } from "@/lib/api-auth";
import { getAdminSupabase } from "@/lib/supabase/admin";

const ROLES = ["cr", "principal", "admin"] as const;

/** Create a user account (CR / Principal / Admin). Admin only. */
export async function POST(request: Request) {
  if (!(await requireAdmin())) return json({ error: "Admins only" }, 403);

  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
    full_name?: string;
    role?: string;
    class_id?: string | null;
  } | null;

  const email = body?.email?.trim().toLowerCase();
  const password = body?.password ?? "";
  const fullName = body?.full_name?.trim() ?? "";
  const role = ROLES.find((r) => r === body?.role);
  const classId = body?.class_id || null;

  if (!email || !role || password.length < 8) {
    return json({ error: "Email, role and a password of at least 8 characters are required" }, 400);
  }
  if (role === "cr" && !classId) return json({ error: "A CR must be linked to a class" }, 400);

  const admin = getAdminSupabase();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !data.user) return json({ error: error?.message ?? "Could not create user" }, 400);

  // The DB trigger already created the profile as 'cr'; set the real role and class.
  const { error: profileError } = await admin
    .from("profiles")
    .upsert({ id: data.user.id, full_name: fullName, email, role, class_id: role === "cr" ? classId : null });
  if (profileError) return json({ error: profileError.message }, 500);

  return json({ id: data.user.id }, 201);
}

/** Delete a user account. Admin only. */
export async function DELETE(request: Request) {
  const me = await requireAdmin();
  if (!me) return json({ error: "Admins only" }, 403);
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return json({ error: "Missing id" }, 400);
  if (id === me) return json({ error: "You can't delete your own account" }, 400);

  const { error } = await getAdminSupabase().auth.admin.deleteUser(id);
  if (error) return json({ error: error.message }, 400);
  return json({ ok: true });
}
