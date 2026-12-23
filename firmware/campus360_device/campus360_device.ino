/*
 * Campus 360 — Principal desk alert device (ESP32)
 *
 * What it does
 *   - Fetches unacknowledged issues from the web app:  GET  /api/device/pending
 *   - Blinks the RGB LED (blue = normal, red = urgent), beeps, shows details on a 16x2 or 20x4 I2C LCD
 *   - NEXT button: show next issue.  ACK button: mark this issue "Seen".
 *     Hold ACK for 2 s: mark ALL issues "Seen".  →  POST /api/device/ack
 *   - Optional MQTT: the web app pushes a "refresh" message the moment an issue is created,
 *     so the alert shows in about 1 second. Without MQTT it polls every POLL_FAST_MS.
 *
 * Libraries (Arduino IDE → Library Manager):
 *   - ArduinoJson        by Benoit Blanchon  (v7)
 *   - PubSubClient       by Nick O'Leary
 *   - LiquidCrystal I2C  by Frank de Brabander
 * Board: "ESP32 Dev Module" (esp32 by Espressif Systems, Boards Manager)
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <PubSubClient.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

#if __has_include("config.h")
#include "config.h"
#else
#error "Copy config.example.h to config.h and fill in your Wi-Fi, API and token values."
#endif

#ifndef PAGE_MS
#define PAGE_MS 5000  // how long each screen of text stays before the next one
#endif

// --------------------------------------------------------------------- State
struct Issue {
  String id;
  String cls;
  String cat;
  String loc;
  String desc;
  bool urgent;
  int mins;
};

// Declared up here (before any function) so the Arduino IDE's auto-generated
// function prototypes can see it.
struct Button {
  int pin;
  bool down;
  unsigned long pressedAt;
  bool longFired;
};

// Explicit prototype keeps the default arguments in one place (Arduino IDE quirk).
void showMessage(const String &a, const String &b = "", const String &c = "", const String &d = "");

const int MAX_ISSUES = 10;
Issue issues[MAX_ISSUES];
int issueCount = 0;
int current = 0;

String knownIds[MAX_ISSUES];  // ids we've already beeped for
int knownCount = 0;

LiquidCrystal_I2C *lcd = nullptr;  // created in setup() once the LCD's I2C address is found
WiFiClientSecure httpsClient;
WiFiClient plainClient;  // used when API_BASE_URL starts with http:// (local dev server)
WiFiClientSecure mqttTls;
PubSubClient mqtt(mqttTls);

unsigned long lastPoll = 0;
unsigned long lastBlink = 0;
unsigned long lastPage = 0;
unsigned long lastMqttTry = 0;
unsigned long lastUrgentBeep = 0;
bool blinkOn = false;
bool fetchNow = true;
bool lastFetchOk = false;
bool firstFetchDone = false;  // so the first result (ok or error) is always drawn
int pageNo = 0;       // which screen of text is showing
String shownId;       // issue currently on the LCD

// --------------------------------------------------------------------- LED / buzzer
void setLed(bool r, bool g, bool b) {
#if LED_COMMON_ANODE
  r = !r; g = !g; b = !b;
#endif
  digitalWrite(PIN_LED_RED, r ? HIGH : LOW);
  digitalWrite(PIN_LED_GREEN, g ? HIGH : LOW);
  digitalWrite(PIN_LED_BLUE, b ? HIGH : LOW);
}

void beep(int times, int onMs, int offMs) {
  for (int i = 0; i < times; i++) {
    digitalWrite(PIN_BUZZER, HIGH);
    delay(onMs);
    digitalWrite(PIN_BUZZER, LOW);
    if (i < times - 1) delay(offMs);
  }
}

// --------------------------------------------------------------------- LCD helpers
String fit(const String &s, int width) {
  if ((int)s.length() >= width) return s.substring(0, width);
  String out = s;
  while ((int)out.length() < width) out += ' ';
  return out;
}

void printRow(int row, const String &text) {
  if (!lcd || row >= LCD_ROWS) return;
  lcd->setCursor(0, row);
  lcd->print(fit(text, LCD_COLS));
}

// a = title, b = spare line, c = main message, d = detail.
// A 20x4 screen shows all four; a 16x2 screen shows the main message and the detail.
void showMessage(const String &a, const String &b, const String &c, const String &d) {
#if LCD_ROWS >= 4
  printRow(0, a);
  printRow(1, b);
  printRow(2, c);
  printRow(3, d);
#else
  printRow(0, c.length() ? c : a);
  printRow(1, d);
#endif
}

// Looks for an LCD on the given pins. Returns its I2C address, or 0 if there is none.
uint8_t findLcd(int sda, int scl) {
  Wire.end();
  Wire.begin(sda, scl);
  for (uint8_t addr = 0x20; addr <= 0x3F; addr++) {  // LCD I2C modules live in this range
    Wire.beginTransmission(addr);
    if (Wire.endTransmission() == 0) {
      Serial.printf("LCD found at 0x%02X on SDA=%d SCL=%d\n", addr, sda, scl);
      return addr;
    }
  }
  return 0;
}

// Tries the documented pins first, then the "ALKS ESP32" board's default I2C pins.
void setupLcd() {
  uint8_t addr = findLcd(21, 22);
  if (!addr) {
    addr = findLcd(27, 14);
    if (addr) Serial.println("NOTE: pins 27 and 14 are also the blue LED and buzzer. Move the LCD to 21 and 22.");
  }
  if (!addr) {
    Wire.end();
    pinMode(PIN_LED_BLUE, OUTPUT);  // give the tested pins back to the LED and buzzer
    pinMode(PIN_BUZZER, OUTPUT);
    Serial.println("LCD NOT FOUND. Check wiring: SDA->GPIO21, SCL->GPIO22, VCC->VIN(5V), GND->GND");
    return;
  }
  lcd = new LiquidCrystal_I2C(addr, LCD_COLS, LCD_ROWS);
  lcd->init();
  lcd->backlight();
  lcd->clear();
}

String ageText(int mins) {
  if (mins < 1) return "now";
  if (mins < 60) return String(mins) + "m";
  return String(mins / 60) + "h";
}

void renderIssue() {
  if (issueCount == 0) {
    String status = WiFi.status() == WL_CONNECTED ? (lastFetchOk ? "Online" : "Server error") : "No WiFi";
#if USE_MQTT
    if (mqtt.connected()) status += " +Live";
#endif
    shownId = "";
    showMessage("  CAMPUS 360", "", "  No new issues", status);
    return;
  }
  if (current >= issueCount) current = 0;
  const Issue &it = issues[current];

  // Top row: "[1/3] TY-CSE-A !!"
  String head = "[" + String(current + 1) + "/" + String(issueCount) + "]" + (LCD_COLS >= 20 ? " " : "") + it.cls;
  String tail = it.urgent ? "!!" : "";
  head = fit(head, LCD_COLS - tail.length()) + tail;
  printRow(0, head);
  // Rows below: the text, one still screen at a time. Start again only when a different
  // issue is shown, so the regular server check doesn't interrupt the reading.
  if (it.id != shownId) {
    shownId = it.id;
    pageNo = 0;
    lastPage = millis();
  }
  drawPage();
}

// Text for the rows below the class name. A line break always starts a new row.
String detailText() {
  const Issue &it = issues[current];
  String age = it.mins < 1 ? String("now") : ageText(it.mins) + " ago";
  return it.cat + "\n@" + it.loc + " " + age + "\n" + it.desc;
}

// Splits text into lines of whole words that fit one LCD row and returns line number `wanted`
// (empty if there is no such line). A single word longer than the row is cut.
// `total` receives the number of lines.
String lineText(const String &text, int wanted, int &total) {
  String result, line;
  int len = text.length();
  int i = 0;
  total = 0;
  while (i <= len) {
    bool stop = i == len || text[i] == '\n';
    if (!stop && text[i] == ' ') { i++; continue; }

    String word;
    if (!stop) {
      int end = i;
      while (end < len && text[end] != ' ' && text[end] != '\n' && end - i < LCD_COLS) end++;
      word = text.substring(i, end);
    }
    bool full = line.length() > 0 && (int)(line.length() + 1 + word.length()) > LCD_COLS;
    if (line.length() > 0 && (stop || full)) {
      if (total == wanted) result = line;
      total++;
      line = "";
    }
    if (stop) { i++; continue; }
    if (line.length() > 0) line += ' ';
    line += word;
    i += word.length();
  }
  return result;
}

// Fills every row below the class name (3 rows on 20x4, 1 row on 16x2).
void drawPage() {
  const int rows = LCD_ROWS - 1;
  String text = detailText();
  int total = 0;
  lineText(text, 0, total);
  if (pageNo * rows >= total) pageNo = 0;  // after the last screen, go back to the first
  for (int r = 0; r < rows; r++) printRow(r + 1, lineText(text, pageNo * rows + r, total));
}

// --------------------------------------------------------------------- Networking
// Opens a request to the web app over HTTPS (Vercel) or plain HTTP (PC on the same Wi-Fi).
bool beginApi(HTTPClient &http, const char *path) {
  String url = String(API_BASE_URL) + path;
  http.setTimeout(8000);
  if (url.startsWith("https://")) return http.begin(httpsClient, url);
  return http.begin(plainClient, url);
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  showMessage("  CAMPUS 360", "", "Connecting WiFi", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 15000) {
    setLed(false, false, (millis() / 250) % 2);
    delay(250);
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("WiFi connected, IP %s, server %s\n", WiFi.localIP().toString().c_str(), API_BASE_URL);
    showMessage("  CAMPUS 360", "", "WiFi connected", WiFi.localIP().toString());
    delay(800);
  } else {
    Serial.println("WiFi failed, retrying");
    showMessage("  CAMPUS 360", "", "WiFi failed", "Retrying...");
  }
}

bool fetchPending() {
  HTTPClient http;
  if (!beginApi(http, "/api/device/pending")) return false;
  http.addHeader("Authorization", String("Bearer ") + DEVICE_TOKEN);
  int code = http.GET();
  if (code != 200) {
    Serial.printf("pending: HTTP %d (%s)\n", code, code < 0 ? http.errorToString(code).c_str() : "");
    http.end();
    return false;
  }

  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, http.getString());
  http.end();
  if (err) {
    Serial.printf("pending: JSON error %s\n", err.c_str());
    return false;
  }

  String previousId = issueCount > 0 ? issues[current].id : "";
  bool newArrived = false;
  bool newUrgent = false;

  issueCount = 0;
  for (JsonObject o : doc["issues"].as<JsonArray>()) {
    if (issueCount >= MAX_ISSUES) break;
    Issue &it = issues[issueCount++];
    it.id = o["id"].as<String>();
    it.cls = o["cls"].as<String>();
    it.cat = o["cat"].as<String>();
    it.loc = o["loc"].as<String>();
    it.desc = o["desc"].as<String>();
    it.urgent = o["urgent"] | false;
    it.mins = o["mins"] | 0;

    bool known = false;
    for (int k = 0; k < knownCount; k++) {
      if (knownIds[k] == it.id) { known = true; break; }
    }
    if (!known) {
      newArrived = true;
      if (it.urgent) newUrgent = true;
    }
  }

  // Remember the current set of ids for next time.
  knownCount = issueCount;
  for (int i = 0; i < issueCount; i++) knownIds[i] = issues[i].id;

  // Keep showing the same issue if it is still there; jump to a new urgent one otherwise.
  current = 0;
  for (int i = 0; i < issueCount; i++) {
    if (issues[i].id == previousId) { current = i; break; }
  }
  if (newUrgent) current = 0;  // server sorts urgent first

  if (newArrived) Serial.printf("pending: %d issue(s) waiting\n", issueCount);
  renderIssue();
  if (newUrgent) {
    beep(3, 400, 150);
    lastUrgentBeep = millis();
  } else if (newArrived) {
    beep(2, 120, 100);
  }
  return true;
}

bool sendAck(const String &id, bool all) {
  HTTPClient http;
  if (!beginApi(http, "/api/device/ack")) return false;
  http.addHeader("Authorization", String("Bearer ") + DEVICE_TOKEN);
  http.addHeader("Content-Type", "application/json");
  String body = all ? "{\"all\":true}" : "{\"id\":\"" + id + "\"}";
  int code = http.POST(body);
  http.end();
  Serial.printf("ack: HTTP %d\n", code);
  return code == 200;
}

#if USE_MQTT
void onMqttMessage(char *topic, byte *payload, unsigned int length) {
  Serial.printf("MQTT on %s\n", topic);
  fetchNow = true;  // the message just says "something changed": fetch the details over HTTPS
}

void ensureMqtt() {
  if (mqtt.connected() || WiFi.status() != WL_CONNECTED) return;
  if (millis() - lastMqttTry < 10000) return;
  lastMqttTry = millis();
  String clientId = "campus360-desk-" + String((uint32_t)ESP.getEfuseMac(), HEX);
  if (mqtt.connect(clientId.c_str(), MQTT_USERNAME, MQTT_PASSWORD)) {
    mqtt.subscribe(MQTT_TOPIC, 1);
    Serial.println("MQTT connected");
    fetchNow = true;  // catch anything we missed while disconnected
  } else {
    Serial.printf("MQTT failed, state %d\n", mqtt.state());
  }
}
#endif

// --------------------------------------------------------------------- Buttons
Button btnAck = {PIN_BTN_ACK, false, 0, false};
Button btnNext = {PIN_BTN_NEXT, false, 0, false};

// Returns 0 = nothing, 1 = short press (on release), 2 = long press (>= 2 s, fires once)
int readButton(Button &b) {
  bool pressed = digitalRead(b.pin) == LOW;
  unsigned long now = millis();
  if (pressed && !b.down) {
    b.down = true;
    b.pressedAt = now;
    b.longFired = false;
  } else if (pressed && b.down && !b.longFired && now - b.pressedAt >= 2000) {
    b.longFired = true;
    return 2;
  } else if (!pressed && b.down) {
    b.down = false;
    if (!b.longFired && now - b.pressedAt >= 40) return 1;  // 40 ms debounce
  }
  return 0;
}

void handleButtons() {
  int next = readButton(btnNext);
  if (next == 1 && issueCount > 1) {
    current = (current + 1) % issueCount;
    renderIssue();
  }

  int ack = readButton(btnAck);
  if (ack == 0 || issueCount == 0) return;
  bool all = ack == 2;
  showMessage("  CAMPUS 360", "", all ? "Marking all seen" : "Marking seen...", "");
  bool ok = sendAck(issues[current].id, all);
  beep(1, ok ? 60 : 600, 0);
  if (!ok) {
    showMessage("  CAMPUS 360", "", "ACK failed", "Check server");
    delay(1200);
  }
  fetchNow = true;
}

// --------------------------------------------------------------------- Arduino
void setup() {
  Serial.begin(115200);
  pinMode(PIN_LED_RED, OUTPUT);
  pinMode(PIN_LED_GREEN, OUTPUT);
  pinMode(PIN_LED_BLUE, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_BTN_ACK, INPUT_PULLUP);
  pinMode(PIN_BTN_NEXT, INPUT_PULLUP);
  digitalWrite(PIN_BUZZER, LOW);
  setLed(false, false, false);

  Serial.println();
  Serial.println("Campus 360 desk device starting");
  setupLcd();
  showMessage("  CAMPUS 360", "", "  Starting...", "");

  // NOTE: setInsecure() skips TLS certificate checks to keep setup simple for a
  // college project. For production, pin the server's root CA with setCACert().
  httpsClient.setInsecure();
  mqttTls.setInsecure();

#if USE_MQTT
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMqttMessage);
  mqtt.setKeepAlive(30);
#endif

  connectWiFi();
  beep(1, 80, 0);
}

void loop() {
  unsigned long now = millis();

  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
    if (WiFi.status() != WL_CONNECTED) {
      setLed(false, false, false);
      delay(2000);
      return;
    }
    fetchNow = true;
  }

#if USE_MQTT
  ensureMqtt();
  mqtt.loop();
  unsigned long pollEvery = mqtt.connected() ? POLL_SLOW_MS : POLL_FAST_MS;
#else
  unsigned long pollEvery = POLL_FAST_MS;
#endif

  if (fetchNow || now - lastPoll >= pollEvery) {
    fetchNow = false;
    lastPoll = now;
    bool ok = fetchPending();
    if (ok != lastFetchOk || !firstFetchDone) {
      firstFetchDone = true;
      lastFetchOk = ok;
      if (issueCount == 0) renderIssue();
    }
  }

  handleButtons();
  now = millis();  // the server check and buttons above can take a while

  // LED: green = all clear, blue blink = new issue(s), red fast blink = urgent issue waiting.
  bool anyUrgent = false;
  for (int i = 0; i < issueCount; i++) anyUrgent |= issues[i].urgent;
  if (issueCount == 0) {
    setLed(false, lastFetchOk, !lastFetchOk && (now / 1000) % 2);  // blue slow blink = server problem
  } else {
    unsigned long period = anyUrgent ? 200 : 500;
    if (now - lastBlink >= period) {
      lastBlink = now;
      blinkOn = !blinkOn;
      setLed(anyUrgent && blinkOn, false, !anyUrgent && blinkOn);
    }
  }

  // Remind every 30 s while an urgent issue is still not acknowledged.
  if (anyUrgent && now - lastUrgentBeep >= 30000) {
    lastUrgentBeep = now;
    beep(2, 300, 150);
  }

  if (issueCount > 0 && now - lastPage >= PAGE_MS) {
    lastPage = now;
    pageNo++;
    drawPage();
  }

  delay(10);
}