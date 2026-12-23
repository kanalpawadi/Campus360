// Copy this file to "config.h" (same folder) and fill in your values.
// config.h is git-ignored so your passwords never get committed.
#pragma once

// ---------- Wi-Fi ----------
#define WIFI_SSID       "YourWiFiName"
#define WIFI_PASSWORD   "YourWiFiPassword"

// ---------- Web app (Vercel) ----------
// No trailing slash.
#define API_BASE_URL    "https://your-app.vercel.app"
// Admin page → Devices → Register device → copy the token shown once.
#define DEVICE_TOKEN    "c360_paste_your_device_token_here"

// ---------- MQTT (HiveMQ Cloud) — optional ----------
// Set USE_MQTT to 0 to rely on polling only (alerts arrive within POLL_FAST_MS).
#define USE_MQTT        1
#define MQTT_HOST       "your-cluster-id.s1.eu.hivemq.cloud"
#define MQTT_PORT       8883
#define MQTT_USERNAME   "campus360-device"
#define MQTT_PASSWORD   "your-mqtt-password"
#define MQTT_TOPIC      "campus360/principal/alerts"

// ---------- Hardware ----------
#define LCD_I2C_ADDR    0x27   // only a fallback: the firmware finds the real address (0x27 or 0x3F) by itself
#define LCD_COLS        20     // 20 for a 20x4 screen, 16 for a 16x2 screen
#define LCD_ROWS        4      // 4 for 20x4, 2 for 16x2

#define PIN_LED_RED     25
#define PIN_LED_GREEN   26
#define PIN_LED_BLUE    27
#define LED_COMMON_ANODE 0     // 1 if your RGB LED is common-anode
#define PIN_BUZZER      14     // active buzzer (+ to pin, - to GND)
#define PIN_BTN_ACK     32     // button to GND (internal pull-up used)
#define PIN_BTN_NEXT    33     // button to GND (internal pull-up used)

// ---------- Timing ----------
#define POLL_FAST_MS    5000   // polling interval when MQTT is off / disconnected
#define POLL_SLOW_MS    30000  // heartbeat interval when MQTT is connected
#define PAGE_MS         5000   // how long each screen of text stays before the next one
