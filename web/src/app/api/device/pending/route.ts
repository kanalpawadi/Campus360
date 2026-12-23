import { authenticateDevice, json } from "@/lib/api-auth";
import { getAdminSupabase } from "@/lib/supabase/admin";

const CATEGORY_SHORT: Record<string, string> = {
  electrical: "ELECTRICAL",
  technical: "TECHNICAL",
  teacher_absent: "TEACHER ABSENT",
  cleanliness: "CLEANLINESS",
  furniture: "FURNITURE",
  other: "OTHER",
};

/** LCDs only show basic ASCII: drop emoji/accents and squeeze whitespace. */
function lcdText(value: string, max: number): string {
  const ascii = value
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return ascii.length > max ? `${ascii.slice(0, max - 3)}...` : ascii;
}

/**
 * ESP32 → GET /api/device/pending   (Authorization: Bearer <device token>)
 * Returns issues not yet acknowledged (status "sent"), urgent first.
 * Every call also counts as the device heartbeat.
 */
export async function GET(request: Request) {
  if (!(await authenticateDevice(request))) return json({ error: "Unknown device" }, 401);

  const { data, error } = await getAdminSupabase()
    .from("issues")
    .select("id, category, location, priority, description, created_at, classes(name)")
    .eq("status", "sent")
    .order("created_at", { ascending: true })
    .limit(20);
  if (error) return json({ error: error.message }, 500);

  const now = Date.now();
  const issues = (data ?? [])
    .map((i) => {
      const cls = (i.classes as unknown as { name: string } | null)?.name ?? "?";
      return {
        id: i.id as string,
        cls: lcdText(cls, 20),
        cat: CATEGORY_SHORT[i.category as string] ?? "OTHER",
        loc: lcdText(i.location as string, 20),
        urgent: i.priority === "urgent",
        desc: lcdText(i.description as string, 120),
        mins: Math.max(0, Math.round((now - new Date(i.created_at as string).getTime()) / 60000)),
      };
    })
    .sort((a, b) => Number(b.urgent) - Number(a.urgent))
    .slice(0, 10);

  return json({
    count: issues.length,
    urgent: issues.filter((i) => i.urgent).length,
    issues,
  });
}
