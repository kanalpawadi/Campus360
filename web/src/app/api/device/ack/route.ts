import { authenticateDevice, json } from "@/lib/api-auth";
import { getAdminSupabase } from "@/lib/supabase/admin";

/**
 * ESP32 ACK button → POST /api/device/ack   (Authorization: Bearer <device token>)
 * Body: {"id":"<issue uuid>"}  or  {"all":true}
 * Marks the issue(s) as "seen"; the CR's page updates live.
 */
export async function POST(request: Request) {
  if (!(await authenticateDevice(request))) return json({ error: "Unknown device" }, 401);

  const body = (await request.json().catch(() => null)) as { id?: string; all?: boolean } | null;
  const query = getAdminSupabase().from("issues").update({ status: "seen" }).eq("status", "sent");

  if (body?.all) {
    const { data, error } = await query.select("id");
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true, acknowledged: data?.length ?? 0 });
  }

  if (!body?.id || !/^[0-9a-f-]{36}$/i.test(body.id)) return json({ error: "Send {id} or {all:true}" }, 400);
  const { data, error } = await query.eq("id", body.id).select("id");
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true, acknowledged: data?.length ?? 0 });
}
