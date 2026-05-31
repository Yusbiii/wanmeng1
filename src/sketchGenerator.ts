import { IoTSettings } from "./types";

export function generateArduinoSketch(settings: IoTSettings, serverUrl: string): string {
  const urlWithoutProtocol = serverUrl ? serverUrl.replace(/^https?:\/\//, "").replace(/\/$/, "") : "YOUR_DASHBOARD_URL";
  
  return `/**
 * =========================================================================
 * SMART HOME IoT - ESP8266 / NodeMCU MULTI-CONTROLLER SKETCH
 * Terintegrasi Ganda: Telegram Bot & Web Dashboard Monitoring
 * Generated secara dinamis oleh Smart Home IoT Dashboard
 * =========================================================================
 */

#include <ESP8266WiFi.h>
#include <WiFiClientSecure.h>
#include <UniversalTelegramBot.h>
#include <ArduinoJson.h>
#include <DHT.h>

// ================= WIFI CONFIGURATION =================
const char* ssid = "${settings.ssid || "Wanspt04"}";
const char* password = "${settings.password || "wanku12345"}";

// ================= TELEGRAM CONFIGURATION =================
#define BOTtoken "${settings.botToken || "8967299231:AAG-MjSP19438DUwighEbrV0B2Icwentbvs"}"
#define CHAT_ID "${settings.chatId || "8960223050"}"

// ================= WEB DASHBOARD CONFIGURATION =================
const char* host = "${urlWithoutProtocol}";
const int httpsPort = 443;

// ================= RELAY PIN CONFIGURATION =================
#define RELAY1 D0
#define RELAY2 D1
#define RELAY3 D2
#define RELAY4 D3

// ================= DHT SENSOR CONFIGURATION =================
#define DHTPIN D4
#define DHTTYPE DHT11

DHT dht(DHTPIN, DHTTYPE);

// ================= NETWORK CLIENTS =================
WiFiClientSecure clientTelegram;
WiFiClientSecure clientWeb;
UniversalTelegramBot bot(BOTtoken, clientTelegram);

// ================= SYSTEM VARIABLES =================
unsigned long lastTimeBotRan = 0;
int botRequestDelay = 1000;

unsigned long lastTimeSyncWeb = 0;
int webSyncDelay = 5000; // Sinkronisasi web setiap 5 detik

bool relayState[4] = {LOW, LOW, LOW, LOW};
bool deviceConnected = false;

// ================= VARIASI MODE =================
bool variasi1Mode = false;
bool variasi2Mode = false;
unsigned long lastRelayChange = 0;
int relayStep = 0;

// ================= SET STATE FUNCTIONS =================

void setRelay(int relay, bool state) {
  int pin;
  switch (relay) {
    case 1: pin = RELAY1; break;
    case 2: pin = RELAY2; break;
    case 3: pin = RELAY3; break;
    case 4: pin = RELAY4; break;
    default: return;
  }
  digitalWrite(pin, state);
  relayState[relay - 1] = state;
}

void allRelayOn() {
  setRelay(1, HIGH);
  setRelay(2, HIGH);
  setRelay(3, HIGH);
  setRelay(4, HIGH);
}

void allRelayOff() {
  setRelay(1, LOW);
  setRelay(2, LOW);
  setRelay(3, LOW);
  setRelay(4, LOW);
}

void variasi1() {
  variasi1Mode = true;
  variasi2Mode = false;
  relayStep = 0;
}

void variasi2() {
  variasi1Mode = false;
  variasi2Mode = true;
  relayStep = 0;
}

void stopVariasi() {
  variasi1Mode = false;
  variasi2Mode = false;
  allRelayOff();
}

// ================= TELEGRAM MENU KEYBOARD =================

void sendMainMenu(String chat_id) {
  String keyboard = R"([
    [{"text":"R1 ON"},{"text":"R1 OFF"}],
    [{"text":"R2 ON"},{"text":"R2 OFF"}],
    [{"text":"R3 ON"},{"text":"R3 OFF"}],
    [{"text":"R4 ON"},{"text":"R4 OFF"}],
    [{"text":"ALL ON"},{"text":"ALL OFF"}],
    [{"text":"VARIASI 1"},{"text":"VARIASI 2"}],
    [{"text":"STOP VARIASI"}],
    [{"text":"STATUS"},{"text":"DHT"}]
  ])";

  bot.sendMessageWithReplyKeyboard(
    chat_id,
    "Kontrol Smart Home (NodeMCU ESP8266 Live)",
    "",
    keyboard,
    true
  );
}

// ================= WEB SYNC API CLIENT =================

void syncWithWebDashboard() {
  clientWeb.setInsecure(); // Mengabaikan verifikasi SSL untuk kemudahan
  
  if (!clientWeb.connect(host, httpsPort)) {
    Serial.println("Gagal terhubung ke Web Dashboard!");
    return;
  }

  float t = dht.readTemperature();
  float h = dht.readHumidity();
  
  if (isnan(t)) t = 25.0;
  if (isnan(h)) h = 60.0;

  // Siapkan payload JSON untuk post sensor & state
  DynamicJsonDocument doc(512);
  doc["temperature"] = t;
  doc["humidity"] = h;
  
  JsonArray relays = doc.createNestedArray("relays");
  relays.add(relayState[0]);
  relays.add(relayState[1]);
  relays.add(relayState[2]);
  relays.add(relayState[3]);

  if (variasi1Mode) {
    doc["variasiMode"] = "VARIASI_1";
  } else if (variasi2Mode) {
    doc["variasiMode"] = "VARIASI_2";
  } else {
    doc["variasiMode"] = "NONE";
  }

  String requestBody;
  serializeJson(doc, requestBody);

  // Buat HTTP POST Request ke server dashboard kita
  clientWeb.print(String("POST ") + "/api/device/sync" + " HTTP/1.1\\r\\n" +
                  "Host: " + host + "\\r\\n" +
                  "Content-Type: application/json\\r\\n" +
                  "Content-Length: " + requestBody.length() + "\\r\\n" +
                  "Connection: close\\r\\n\\r\\n" +
                  requestBody);

  // Baca respon dari server untuk sinkronisasi paksa jika ditekan di Web
  String response = "";
  while (clientWeb.connected()) {
    String line = clientWeb.readStringUntil('\\n');
    if (line == "\\r") {
      break;
    }
  }
  
  // Ambil body JSON
  if (clientWeb.available()) {
    response = clientWeb.readString();
  }

  // Jika response tidak kosong, lakukan parse state terbaru dari web
  if (response.length() > 0) {
    DynamicJsonDocument respDoc(512);
    DeserializationError error = deserializeJson(respDoc, response);
    
    if (!error) {
      // Baca status relay yang diinginkan oleh user dari Dashboard Web
      if (respDoc.containsKey("relays")) {
        bool targetR1 = respDoc["relays"][0];
        bool targetR2 = respDoc["relays"][1];
        bool targetR3 = respDoc["relays"][2];
        bool targetR4 = respDoc["relays"][3];

        String targetVariasi = respDoc["variasiMode"].as<String>();

        // Terapkan jika berbeda
        if (targetVariasi == "VARIASI_1" && !variasi1Mode) {
          variasi1();
        } else if (targetVariasi == "VARIASI_2" && !variasi2Mode) {
          variasi2();
        } else if (targetVariasi == "NONE" && (variasi1Mode || variasi2Mode)) {
          stopVariasi();
        }

        // Terapkan relay manual hanya jika tidak berada dalam Mode Variasi
        if (!variasi1Mode && !variasi2Mode) {
          if (targetR1 != relayState[0]) setRelay(1, targetR1);
          if (targetR2 != relayState[1]) setRelay(2, targetR2);
          if (targetR3 != relayState[2]) setRelay(3, targetR3);
          if (targetR4 != relayState[3]) setRelay(4, targetR4);
        }
      }
    }
  }

  clientWeb.stop();
}

// ================= TELEGRAM HANDLE MESSAGES =================

void handleNewMessages(int numNewMessages) {
  for (int i = 0; i < numNewMessages; i++) {
    String chat_id = bot.messages[i].chat_id;

    if (chat_id != CHAT_ID) {
      bot.sendMessage(chat_id, "Unauthorized Access", "");
      continue;
    }

    String text = bot.messages[i].text;
    text.toLowerCase();
    Serial.println("Pesan Telegram Masuk: " + text);

    if (text == "/start" || text == "/menu") {
      sendMainMenu(chat_id);
    }
    else if (text == "r1 on") {
      stopVariasi();
      setRelay(1, HIGH);
      bot.sendMessage(chat_id, "Relay 1 ON", "");
      syncWithWebDashboard(); // sync instant ke web
    }
    else if (text == "r1 off") {
      stopVariasi();
      setRelay(1, LOW);
      bot.sendMessage(chat_id, "Relay 1 OFF", "");
      syncWithWebDashboard();
    }
    else if (text == "r2 on") {
      stopVariasi();
      setRelay(2, HIGH);
      bot.sendMessage(chat_id, "Relay 2 ON", "");
      syncWithWebDashboard();
    }
    else if (text == "r2 off") {
      stopVariasi();
      setRelay(2, LOW);
      bot.sendMessage(chat_id, "Relay 2 OFF", "");
      syncWithWebDashboard();
    }
    else if (text == "r3 on") {
      stopVariasi();
      setRelay(3, HIGH);
      bot.sendMessage(chat_id, "Relay 3 ON", "");
      syncWithWebDashboard();
    }
    else if (text == "r3 off") {
      stopVariasi();
      setRelay(3, LOW);
      bot.sendMessage(chat_id, "Relay 3 OFF", "");
      syncWithWebDashboard();
    }
    else if (text == "r4 on") {
      stopVariasi();
      setRelay(4, HIGH);
      bot.sendMessage(chat_id, "Relay 4 ON", "");
      syncWithWebDashboard();
    }
    else if (text == "r4 off") {
      stopVariasi();
      setRelay(4, LOW);
      bot.sendMessage(chat_id, "Relay 4 OFF", "");
      syncWithWebDashboard();
    }
    else if (text == "all on") {
      stopVariasi();
      allRelayOn();
      bot.sendMessage(chat_id, "Semua relay ON", "");
      syncWithWebDashboard();
    }
    else if (text == "all off") {
      stopVariasi();
      allRelayOff();
      bot.sendMessage(chat_id, "Semua relay OFF", "");
      syncWithWebDashboard();
    }
    else if (text == "variasi 1") {
      variasi1();
      bot.sendMessage(chat_id, "Variasi 1 aktif", "");
      syncWithWebDashboard();
    }
    else if (text == "variasi 2") {
      variasi2();
      bot.sendMessage(chat_id, "Variasi 2 aktif", "");
      syncWithWebDashboard();
    }
    else if (text == "stop variasi") {
      stopVariasi();
      bot.sendMessage(chat_id, "Variasi dimatikan", "");
      syncWithWebDashboard();
    }
    else if (text == "dht" || text == "/sensor") {
      float t = dht.readTemperature();
      float h = dht.readHumidity();

      if (isnan(t) || isnan(h)) {
        bot.sendMessage(chat_id, "Sensor gagal dibaca", "");
      } else {
        String msg = "Suhu : " + String(t, 1) + " C\\nKelembapan : " + String(h, 1) + " %";
        bot.sendMessage(chat_id, msg, "");
      }
    }
    else if (text == "status") {
      String msg = "STATUS SMART HOME:\\n";
      for (int i = 0; i < 4; i++) {
        msg += "Relay " + String(i + 1) + " : " + (relayState[i] ? "ON\\n" : "OFF\\n");
      }
      bot.sendMessage(chat_id, msg, "");
    }
  }
}

// ================= MAIN SETUP =================

void setup() {
  Serial.begin(115200);

  pinMode(RELAY1, OUTPUT);
  pinMode(RELAY2, OUTPUT);
  pinMode(RELAY3, OUTPUT);
  pinMode(RELAY4, OUTPUT);

  allRelayOff();
  dht.begin();

  WiFi.begin(ssid, password);
  clientTelegram.setInsecure(); // untuk TLS telegram Telegram API
  clientWeb.setInsecure();      // untuk TLS website

  Serial.println("Connecting WiFi...");
  while (WiFi.status() != WL_CONNECTED) {
    delay(1000);
    Serial.print(".");
  }

  Serial.println("\\nWiFi Connected!");
  Serial.print("IP Address : ");
  Serial.println(WiFi.localIP());

  // Kirim feedback ke Telegram bahwa alat online
  if (!deviceConnected) {
    bot.sendMessage(CHAT_ID, "NodeMCU ESP8266 ONLINE\\nIP : " + WiFi.localIP().toString(), "");
    deviceConnected = true;
  }
}

// ================= MAIN LOOP =================

void loop() {
  // --- Simulasikan Variasi 1 ---
  if (variasi1Mode) {
    if (millis() - lastRelayChange > 1000) {
      allRelayOff();
      relayStep++;
      if (relayStep > 4) {
        relayStep = 1;
      }
      setRelay(relayStep, HIGH);
      lastRelayChange = millis();
    }
  }

  // --- Simulasikan Variasi 2 ---
  if (variasi2Mode) {
    if (millis() - lastRelayChange > 1000) {
      if (relayStep == 0) {
        setRelay(1, LOW);
        setRelay(2, HIGH);
        setRelay(3, LOW);
        setRelay(4, HIGH);
        relayStep = 1;
      } else {
        setRelay(1, HIGH);
        setRelay(2, LOW);
        setRelay(3, HIGH);
        setRelay(4, LOW);
        relayStep = 0;
      }
      lastRelayChange = millis();
    }
  }

  // --- Telegram polling loop ---
  if (millis() > lastTimeBotRan + botRequestDelay) {
    int numNewMessages = bot.getUpdates(bot.last_message_received + 1);
    while (numNewMessages) {
      handleNewMessages(numNewMessages);
      numNewMessages = bot.getUpdates(bot.last_message_received + 1);
    }
    lastTimeBotRan = millis();
  }

  // --- Sync Web Dashboard loop ---
  if (millis() - lastTimeSyncWeb > webSyncDelay) {
    syncWithWebDashboard();
    lastTimeSyncWeb = millis();
  }
}
`;
}
