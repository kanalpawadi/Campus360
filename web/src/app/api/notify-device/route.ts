import mqtt from "mqtt";
import { json, safeEqual } from "@/lib/api-auth";

/**
 * Supabase Database Webhook (table "issues", events INSERT + UPDATE) → this route →
 * publishes a tiny "refresh" message to the MQTT broker. The ESP32 is subscribed to
 * that topic and immediately calls /api/device/pending, so the alert appears in ~1 s.
 *
 * Required header (set it in the webhook config): x-webhook-secret: <WEBHOOK_SECRET>
 */
export async function POST(request: Request) {
  const secret = process.env.WEBHOOK_SECRET;
  const given = request.headers.get("x-webhook-secret") ?? "";
  if (!secret || !safeEqual(given, secret)) return json({ error: "Forbidden" }, 403);

  const payload = (await request.json().catch(() => null)) as {
    type?: string;
    record?: { priority?: string; status?: string };
  } | null;

  const url = process.env.MQTT_URL;
  if (!url) return json({ ok: true, skipped: "MQTT_URL not set; device will pick it up by polling" });

  const message = JSON.stringify({
    event: payload?.type === "INSERT" ? "new" : "update",
    urgent: payload?.record?.priority === "urgent",
  });

  try {
    const client = await mqtt.connectAsync(url, {
      username: process.env.MQTT_USERNAME,
      password: process.env.MQTT_PASSWORD,
      clientId: `campus360-web-${Math.random().toString(16).slice(2, 10)}`,
      connectTimeout: 5000,
      reconnectPeriod: 0,
    });
    await client.publishAsync(process.env.MQTT_TOPIC || "campus360/principal/alerts", message, { qos: 1 });
    await client.endAsync();
    return json({ ok: true });
  } catch (err) {
    return json({ error: `MQTT publish failed: ${(err as Error).message}` }, 502);
  }
}
