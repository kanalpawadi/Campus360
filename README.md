# Campus 360

**Live app: [campus360-swart.vercel.app](https://campus360-swart.vercel.app)**

Class Representatives report classroom and lab issues from a web app. An ESP32 device on the
Principal's desk blinks, beeps and shows the issue on an LCD. The Principal presses **ACK**, and the CR
sees the status change live: **Sent → Seen → In progress → Resolved**.

```
CR (phone) ──► Next.js on Vercel ──► Supabase (Auth, Postgres, Realtime, Storage)
                     ▲                         │ Database Webhook (INSERT/UPDATE)
                     │ HTTPS                   ▼
          ESP32 ◄── MQTT (HiveMQ) ◄── /api/notify-device
     (LCD · LED · buzzer · ACK/NEXT)
```

| Folder | What it is |
|---|---|
| `web/` | Next.js 16 + Tailwind web app (CR, Principal, Admin pages and device API) |
| `supabase/` | `schema.sql` (tables, security rules, realtime, storage) and `seed.sql` |
| `firmware/campus360_device/` | ESP32 Arduino sketch for the desk device |

Every service used has a free plan: Vercel Hobby, Supabase Free, HiveMQ Cloud Serverless.

---

## 1. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. **SQL Editor → New query**: paste all of `supabase/schema.sql` and run it. Then run `supabase/seed.sql`
   (sample classes; edit the names first if you want).
3. **Authentication → Sign In / Providers → Email**: turn **off** "Allow new users to sign up".
   Accounts are created only by the admin.
4. **Authentication → Users → Add user**: create your own admin account (tick *Auto Confirm User*).
   Then promote it in the SQL Editor:
   ```sql
   update public.profiles set role = 'admin', full_name = 'Campus Admin'
    where id = (select id from auth.users where email = 'you@example.com');
   ```
5. **Project Settings → API**: copy the *Project URL*, the *anon public* key and the *service_role* key.

## 2. Run the web app locally

```powershell
cd web
copy .env.example .env.local    # then fill in the values
npm install
npm run dev
```

Open http://localhost:3360, sign in as the admin, then on **Admin**:
- **Classes**: check or add classes.
- **Users**: create the Principal account and one CR account per class.
- **Devices**: register the desk device and **copy the token** (shown only once).

## 3. Deploy to Vercel

1. Push this repository to GitHub.
2. In Vercel: **Add New → Project**, import the repo, set **Root Directory = `web`**.
3. Add the environment variables from `web/.env.example` (Settings → Environment Variables), then deploy.
4. Your app is at `https://<project>.vercel.app` (this project: [campus360-swart.vercel.app](https://campus360-swart.vercel.app)). On a phone, use *Add to Home Screen* to install it like an app.

## 4. MQTT for instant alerts (optional, recommended)

Without MQTT the device polls every 10 seconds, which already works. MQTT makes alerts arrive in about 1 second.

1. Create a free **Serverless** cluster at [console.hivemq.cloud](https://console.hivemq.cloud).
2. **Access Management**: create two credentials, `campus360-web` and `campus360-device`.
3. Put the host, port 8883 and the web credentials in Vercel (`MQTT_URL=mqtts://<host>:8883`, `MQTT_USERNAME`, `MQTT_PASSWORD`).
4. In Supabase: **Database → Webhooks → Create a new hook**
   - Table: `issues`, Events: **Insert** and **Update**
   - Type: HTTP Request, Method: POST, URL: `https://<project>.vercel.app/api/notify-device`
   - HTTP Headers: add `x-webhook-secret` = the same value as `WEBHOOK_SECRET` in Vercel.

## 5. The desk device (ESP32)

### Parts

| Part | Notes |
|---|---|
| ESP32 DevKit (30 or 38 pin) | Built-in Wi-Fi |
| 20x4 LCD with I2C backpack | Address usually `0x27` or `0x3F` |
| RGB LED (common cathode) + 3 × 220 Ω resistors | Or 3 separate LEDs |
| Active buzzer (5V or 3.3V) | |
| 2 push buttons | ACK and NEXT |
| USB 5V adapter | |

### Wiring

| ESP32 pin | Connects to |
|---|---|
| GPIO 21 (SDA) | LCD SDA |
| GPIO 22 (SCL) | LCD SCL |
| VIN (5V) / GND | LCD VCC / GND |
| GPIO 25 → 220 Ω | LED red leg |
| GPIO 26 → 220 Ω | LED green leg |
| GPIO 27 → 220 Ω | LED blue leg |
| GND | LED common (cathode) |
| GPIO 14 | Buzzer + (buzzer − to GND) |
| GPIO 32 | ACK button (other side to GND) |
| GPIO 33 | NEXT button (other side to GND) |

### Flash it

1. Install the **Arduino IDE**, then in Boards Manager install **esp32 by Espressif Systems**.
2. In Library Manager install **ArduinoJson** (v7), **PubSubClient** and **LiquidCrystal I2C** (Frank de Brabander).
3. In `firmware/campus360_device/`, copy `config.example.h` to `config.h` and fill in the Wi-Fi details,
   your Vercel URL, the device token and the MQTT device credentials (or set `USE_MQTT 0`).
4. Open `campus360_device.ino`, choose board **ESP32 Dev Module**, select the COM port and upload.

### How it behaves

| Device shows | Meaning |
|---|---|
| Green LED, "No new issues" | All clear |
| Blue blinking LED + 2 short beeps | New normal issue |
| Red fast-blinking LED + 3 long beeps, repeated every 30 s | Urgent issue not yet acknowledged |
| Blue slow blink, "Server error" | Can't reach the web app (check the URL or token) |
| **NEXT** | Show the next waiting issue |
| **ACK** (short press) | Mark the shown issue *Seen* |
| **ACK** (hold 2 s) | Mark all waiting issues *Seen* |

LCD layout:
```
[1/3] TY-CSE-A    !!
ELECTRICAL
@Lab 2 4m ago
Fan switch is
```

Long descriptions are shown one full screen at a time, in whole words. Each screen stays for `PAGE_MS`
(5 seconds by default). For a 16x2 LCD, set `LCD_COLS 16` and `LCD_ROWS 2` in `config.h`.

## Roles

| Role | Can do |
|---|---|
| CR | Report issues for their own class, watch their class's issues live |
| Principal | Live dashboard, change status, add notes for the CR, reports |
| Admin | Everything above plus manage users, classes and devices |

Security is enforced in the database with Row Level Security, not only in the UI. The device uses its
own token and never sees the Supabase keys.

## Free-plan notes

- Supabase pauses a free project after about 1 week without activity. The device's regular heartbeat
  keeps it active while the device is on. Otherwise, resume it from the dashboard.
- Vercel Hobby is for non-commercial use, which is fine for a college project.
- Campus Wi-Fi with a browser login page (captive portal) won't work for the ESP32. Use a phone hotspot or a
  separate router for the demo.
