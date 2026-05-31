import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { RobotState, IoTSettings, ChatMessage } from "./src/types";

const app = express();
const PORT = 3000;

app.use(express.json());

// In-Memory Database State matching the ESP8266 variables
let robotState: RobotState = {
  relays: [false, false, false, false],
  temperature: 24.5,
  humidity: 55.0,
  variasiMode: 'NONE',
  lastUpdated: new Date().toISOString(),
  deviceConnected: true,
};

let ioTSettings: IoTSettings = {
  ssid: "Wanspt04",
  password: "wanku12345",
  botToken: "8967299231:AAG-MjSP19438DUwighEbrV0B2Icwentbvs",
  chatId: "8960223050",
};

// Logs representing Telegram messages OR ESP8266 actions
let chatHistory: ChatMessage[] = [
  {
    id: "init",
    sender: "esp8266",
    text: "ESP8266 ONLINE\nIP: 192.168.1.100",
    timestamp: new Date().toISOString(),
  },
];

// Helper to add chat messages
function addLog(sender: 'user' | 'bot' | 'esp8266', text: string) {
  chatHistory.push({
    id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    sender,
    text,
    timestamp: new Date().toISOString(),
  });
  // Keep history manageable
  if (chatHistory.length > 50) {
    chatHistory.shift();
  }
}

// Function to send actual telegram notification if credentials exist
async function sendTelegramNotification(text: string) {
  if (!ioTSettings.botToken || !ioTSettings.chatId || ioTSettings.botToken.startsWith("YOUR_")) {
    console.log(`[Telegram Simulation] ${text}`);
    return;
  }
  try {
    const url = `https://api.telegram.org/bot${ioTSettings.botToken}/sendMessage`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: ioTSettings.chatId,
        text: text,
      }),
    });
    const resData = await response.json();
    console.log(`[Telegram Real API Status]:`, resData.ok ? "Sent successfully!" : "Failed to send");
  } catch (err) {
    console.error("Error sending Telegram message:", err);
  }
}

// Interval mechanism for lamp variations simulation (running every 1 second in background if selected)
let variationInterval: NodeJS.Timeout | null = null;
let lastStep = 0;

function runVariationCycle() {
  if (robotState.variasiMode === 'NONE') {
    if (variationInterval) {
      clearInterval(variationInterval);
      variationInterval = null;
    }
    return;
  }

  if (variationInterval) {
    clearInterval(variationInterval);
  }

  variationInterval = setInterval(() => {
    if (robotState.variasiMode === 'VARIASI_1') {
      // Variasi 1: Turn off all, then chase relay 1, 2, 3, 4 sequentially
      const newRelays: [boolean, boolean, boolean, boolean] = [false, false, false, false];
      lastStep = (lastStep % 4) + 1; // 1, 2, 3, 4
      newRelays[lastStep - 1] = true;
      robotState.relays = newRelays;
      robotState.lastUpdated = new Date().toISOString();
    } else if (robotState.variasiMode === 'VARIASI_2') {
      // Variasi 2: Alternate relay 1&3 on, 2&4 off, then swap
      lastStep = lastStep === 0 ? 1 : 0;
      if (lastStep === 1) {
        robotState.relays = [true, false, true, false];
      } else {
        robotState.relays = [false, true, false, true];
      }
      robotState.lastUpdated = new Date().toISOString();
    }
  }, 1000);
}

// --- REST API ENDPOINTS ---

// Get Status of IoT smart home
app.get("/api/iot/status", (req, res) => {
  res.json({
    state: robotState,
    settings: ioTSettings,
    logs: chatHistory,
  });
});

// Update Settings
app.post("/api/iot/settings", (req, res) => {
  const { ssid, password, botToken, chatId } = req.body;
  if (ssid !== undefined) ioTSettings.ssid = ssid;
  if (password !== undefined) ioTSettings.password = password;
  if (botToken !== undefined) ioTSettings.botToken = botToken;
  if (chatId !== undefined) ioTSettings.chatId = chatId;

  addLog("esp8266", `WiFi Settings Updated. Target SSID: ${ioTSettings.ssid}`);
  res.json({ success: true, settings: ioTSettings });
});

// Manual Relay Control from Web Dashboard
app.post("/api/iot/control-relay", async (req, res) => {
  const { channel, state } = req.body; // channel: 1-4, state: boolean
  if (channel >= 1 && channel <= 4) {
    // If a variation was active, manual action cancels it
    if (robotState.variasiMode !== 'NONE') {
      robotState.variasiMode = 'NONE';
      runVariationCycle();
      addLog("esp8266", "Variasi dihentikan karena kontrol relay manual.");
    }

    robotState.relays[channel - 1] = state;
    robotState.lastUpdated = new Date().toISOString();
    
    const label = `Relay ${channel} ${state ? 'ON' : 'OFF'}`;
    addLog("esp8266", label);

    // Send Real or Mock telegram notification
    await sendTelegramNotification(`[Dashboard Web]: ${label}`);
    res.json({ success: true, state: robotState });
  } else {
    res.status(400).json({ error: "Invalid channel" });
  }
});

// Control All Relays
app.post("/api/iot/control-all", async (req, res) => {
  const { state } = req.body; // boolean
  robotState.variasiMode = 'NONE';
  runVariationCycle();

  robotState.relays = [state, state, state, state];
  robotState.lastUpdated = new Date().toISOString();

  const label = state ? "Semua Relay ON" : "Semua Relay OFF";
  addLog("esp8266", label);
  
  await sendTelegramNotification(`[Dashboard Web]: ${label}`);
  res.json({ success: true, state: robotState });
});

// Update variations mode
app.post("/api/iot/variasi", async (req, res) => {
  const { mode } = req.body; // 'NONE' | 'VARIASI_1' | 'VARIASI_2'
  if (mode === 'NONE' || mode === 'VARIASI_1' || mode === 'VARIASI_2') {
    robotState.variasiMode = mode;
    robotState.lastUpdated = new Date().toISOString();
    
    // reset relays on change
    if (mode === 'NONE') {
      robotState.relays = [false, false, false, false];
    }
    
    runVariationCycle();

    const label = mode === 'NONE' ? "Variasi dimatikan" : `${mode === 'VARIASI_1' ? 'Variasi 1' : 'Variasi 2'} aktif`;
    addLog("esp8266", label);
    
    await sendTelegramNotification(`[Dashboard Web]: ${label}`);
    res.json({ success: true, state: robotState });
  } else {
    res.status(400).json({ error: "Invalid variation mode" });
  }
});

// Simulate sensor readings (DHT11/DHT22)
app.post("/api/iot/dht", (req, res) => {
  const { temperature, humidity } = req.body;
  if (temperature !== undefined) robotState.temperature = parseFloat(temperature);
  if (humidity !== undefined) robotState.humidity = parseFloat(humidity);
  robotState.lastUpdated = new Date().toISOString();
  
  res.json({ success: true, state: robotState });
});

// Reset Logs
app.post("/api/iot/clear-logs", (req, res) => {
  chatHistory = [
    {
      id: "init",
      sender: "esp8266",
      text: "Logs diduplikasi/dibersihkan. Sistem berjalan.",
      timestamp: new Date().toISOString(),
    }
  ];
  res.json({ success: true, logs: chatHistory });
});

// COMMAND INTERPRETER FOR TELEGRAM (Process text/voice commands)
app.post("/api/iot/telegram-command", async (req, res) => {
  const { text } = req.body;
  if (!text) {
    return res.status(400).json({ error: "Text is required" });
  }

  const cleanText = text.trim().toLowerCase();
  addLog("user", text); // Log the incoming message as a Telegram user message

  let botReply = "";

  // Voice Command / Language Matching Logic supporting Standard Text and Indonesian Voice commands:
  // "nyalakan lampu 1" -> r1 on, "matikan lampu 1" -> r1 off
  // "berap temperatur" -> dht, "berapa kelembapan" -> dht
  // "nyalakan variasi 1" -> variasi 1, "nyalakan variasi 2" -> variasi 2

  if (cleanText === "/start" || cleanText === "/menu" || cleanText === "menu") {
    botReply = "Kontrol Smart Home:\n" +
               "🤖 Gunakan tombol keyboard:\n" +
               "- R1 ON / OFF | R2 ON / OFF\n" +
               "- R3 ON / OFF | R4 ON / OFF\n" +
               "- ALL ON / OFF\n" +
               "- VARIASI 1 / 2 | STOP VARIASI\n" +
               "- STATUS | DHT";
  } else if (cleanText === "r1 on" || cleanText.includes("nyalakan lampu 1") || cleanText.includes("nyalakan r1") || cleanText === "/lampu1_on") {
    robotState.variasiMode = 'NONE';
    runVariationCycle();
    robotState.relays[0] = true;
    robotState.lastUpdated = new Date().toISOString();
    botReply = "Relay 1 ON";
  } else if (cleanText === "r1 off" || cleanText.includes("matikan lampu 1") || cleanText.includes("matikan r1") || cleanText === "/lampu1_off") {
    robotState.variasiMode = 'NONE';
    runVariationCycle();
    robotState.relays[0] = false;
    robotState.lastUpdated = new Date().toISOString();
    botReply = "Relay 1 OFF";
  } else if (cleanText === "r2 on" || cleanText.includes("nyalakan lampu 2") || cleanText.includes("nyalakan r2")) {
    robotState.variasiMode = 'NONE';
    runVariationCycle();
    robotState.relays[1] = true;
    robotState.lastUpdated = new Date().toISOString();
    botReply = "Relay 2 ON";
  } else if (cleanText === "r2 off" || cleanText.includes("matikan lampu 2") || cleanText.includes("matikan r2")) {
    robotState.variasiMode = 'NONE';
    runVariationCycle();
    robotState.relays[1] = false;
    robotState.lastUpdated = new Date().toISOString();
    botReply = "Relay 2 OFF";
  } else if (cleanText === "r3 on" || cleanText.includes("nyalakan lampu 3") || cleanText.includes("nyalakan r3")) {
    robotState.variasiMode = 'NONE';
    runVariationCycle();
    robotState.relays[2] = true;
    robotState.lastUpdated = new Date().toISOString();
    botReply = "Relay 3 ON";
  } else if (cleanText === "r3 off" || cleanText.includes("matikan lampu 3") || cleanText.includes("matikan r3")) {
    robotState.variasiMode = 'NONE';
    runVariationCycle();
    robotState.relays[2] = false;
    robotState.lastUpdated = new Date().toISOString();
    botReply = "Relay 3 OFF";
  } else if (cleanText === "r4 on" || cleanText.includes("nyalakan lampu 4") || cleanText.includes("nyalakan r4")) {
    robotState.variasiMode = 'NONE';
    runVariationCycle();
    robotState.relays[3] = true;
    robotState.lastUpdated = new Date().toISOString();
    botReply = "Relay 4 ON";
  } else if (cleanText === "r4 off" || cleanText.includes("matikan lampu 4") || cleanText.includes("matikan r4")) {
    robotState.variasiMode = 'NONE';
    runVariationCycle();
    robotState.relays[3] = false;
    robotState.lastUpdated = new Date().toISOString();
    botReply = "Relay 4 OFF";
  } else if (cleanText === "all on" || cleanText.includes("nyalakan semua lampu") || cleanText.includes("nyalakan semua relay") || cleanText === "/all_on") {
    robotState.variasiMode = 'NONE';
    runVariationCycle();
    robotState.relays = [true, true, true, true];
    robotState.lastUpdated = new Date().toISOString();
    botReply = "Semua relay ON";
  } else if (cleanText === "all off" || cleanText.includes("matikan semua lampu") || cleanText.includes("matikan semua relay") || cleanText === "/all_off" || cleanText.includes("matikan lampu")) {
    robotState.variasiMode = 'NONE';
    runVariationCycle();
    robotState.relays = [false, false, false, false];
    robotState.lastUpdated = new Date().toISOString();
    botReply = "Semua relay OFF";
  } else if (cleanText === "variasi 1" || cleanText.includes("nyalakan variasi 1") || cleanText.includes("variasi satu")) {
    robotState.variasiMode = 'VARIASI_1';
    runVariationCycle();
    robotState.lastUpdated = new Date().toISOString();
    botReply = "Variasi 1 aktif";
  } else if (cleanText === "variasi 2" || cleanText.includes("nyalakan variasi 2") || cleanText.includes("variasi dua")) {
    robotState.variasiMode = 'VARIASI_2';
    runVariationCycle();
    robotState.lastUpdated = new Date().toISOString();
    botReply = "Variasi 2 aktif";
  } else if (cleanText === "stop variasi" || cleanText.includes("hentikan variasi") || cleanText.includes("matikan variasi")) {
    robotState.variasiMode = 'NONE';
    robotState.relays = [false, false, false, false];
    runVariationCycle();
    robotState.lastUpdated = new Date().toISOString();
    botReply = "Variasi dimatikan";
  } else if (cleanText === "dht" || cleanText === "/sensor" || cleanText.includes("dht") || cleanText.includes("suhu") || cleanText.includes("temperatur") || cleanText.includes("kelembapan") || cleanText.includes("kelembaban")) {
    const t = robotState.temperature;
    const h = robotState.humidity;
    botReply = `Suhu : ${t.toFixed(1)} C\nKelembapan : ${h.toFixed(1)} %`;
  } else if (cleanText === "status" || cleanText === "/status" || cleanText.includes("status")) {
    let msg = "";
    for (let i = 0; i < 4; i++) {
      msg += `Relay ${i + 1} : ${robotState.relays[i] ? "ON\n" : "OFF\n"}`;
    }
    // append variasi
    msg += `Variasi: ${robotState.variasiMode !== 'NONE' ? robotState.variasiMode : 'Mati'}`;
    botReply = msg;
  } else {
    // Generik voice/text command handler for other natural inputs
    if (cleanText.includes("nyalakan")) {
      // try to infer
      if (cleanText.includes("1")) {
        robotState.relays[0] = true; botReply = "Relay 1 ON";
      } else if (cleanText.includes("2")) {
        robotState.relays[1] = true; botReply = "Relay 2 ON";
      } else if (cleanText.includes("3")) {
        robotState.relays[2] = true; botReply = "Relay 3 ON";
      } else if (cleanText.includes("4")) {
        robotState.relays[3] = true; botReply = "Relay 4 ON";
      } else {
        botReply = "Perintah suara 'nyalakan' tidak spesifik. Sebutkan nomor lampu (1-4).";
      }
    } else if (cleanText.includes("matikan")) {
      if (cleanText.includes("1")) {
        robotState.relays[0] = false; botReply = "Relay 1 OFF";
      } else if (cleanText.includes("2")) {
        robotState.relays[1] = false; botReply = "Relay 2 OFF";
      } else if (cleanText.includes("3")) {
        robotState.relays[2] = false; botReply = "Relay 3 OFF";
      } else if (cleanText.includes("4")) {
        robotState.relays[3] = false; botReply = "Relay 4 OFF";
      } else {
        botReply = "Perintah suara 'matikan' tidak spesifik. Sebutkan nomor lampu (1-4).";
      }
    } else {
      botReply = `Perintah [${text}] tidak dikenali. Ketik '/start' atau 'status' untuk menu bantuan.`;
    }
  }

  addLog("bot", botReply);
  
  // Also push actual update if the user has connected real bot
  await sendTelegramNotification(botReply);

  res.json({
    success: true,
    reply: botReply,
    state: robotState,
    logs: chatHistory,
  });
});

// REAL DUAL-SYNC API FOR THE PHYSICAL ESP8266/ESP32 CHIP!
// The NodeMCU can fetch desired relay states with GET and POST its current DHT readings.
app.get("/api/device/sync", (req, res) => {
  // Returns instructions or simple state so the ESP can fetch.
  // We return a simple compact JSON representing what the relays should be
  res.json({
    relays: robotState.relays,
    variasiMode: robotState.variasiMode,
  });
});

app.post("/api/device/sync", (req, res) => {
  const { temperature, humidity, relays, variasiMode } = req.body;
  
  // ESP updates our system
  if (temperature !== undefined) robotState.temperature = parseFloat(temperature);
  if (humidity !== undefined) robotState.humidity = parseFloat(humidity);
  if (relays !== undefined && Array.isArray(relays) && relays.length === 4) {
    robotState.relays = relays as [boolean, boolean, boolean, boolean];
  }
  if (variasiMode !== undefined) {
    robotState.variasiMode = variasiMode;
  }
  
  robotState.deviceConnected = true;
  robotState.lastUpdated = new Date().toISOString();
  
  addLog("esp8266", `Sinkronisasi node fisik: Temp=${robotState.temperature}°C, Hum=${robotState.humidity}%, Relay=[${robotState.relays.map(r => r ? 'ON':'OFF').join(',')}]`);
  
  // Return target relays back to device
  res.json({
    status: "ok",
    relays: robotState.relays,
    variasiMode: robotState.variasiMode,
  });
});


// FRONTEND SETUP & SERVING VITE MIDDLEWARE
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // Fallback to index.html for SPA
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[IoT Backend Server] running on http://localhost:${PORT} in ${process.env.NODE_ENV || 'development'} mode.`);
  });
}

startServer();
