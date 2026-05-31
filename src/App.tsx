import React, { useState, useEffect, useRef } from "react";
import { 
  Thermometer, 
  Droplets, 
  Power, 
  Play, 
  Square, 
  Settings, 
  Bot, 
  Cpu, 
  Wifi, 
  Terminal, 
  Copy, 
  Check, 
  Send, 
  Volume2, 
  RefreshCw, 
  Sliders, 
  Code, 
  Smartphone, 
  AlertCircle, 
  Info,
  Lock,
  MessageSquare,
  Sparkles,
  Zap
} from "lucide-react";
import { RobotState, IoTSettings, ChatMessage } from "./types";
import { generateArduinoSketch } from "./sketchGenerator";

export default function App() {
  // Application State
  const [state, setState] = useState<RobotState>({
    relays: [false, false, false, false],
    temperature: 28.5,
    humidity: 64.0,
    variasiMode: "NONE",
    lastUpdated: new Date().toISOString(),
    deviceConnected: true,
  });

  const [settings, setSettings] = useState<IoTSettings>({
    ssid: "Wanspt04",
    password: "wanku12345",
    botToken: "8967299231:AAG-MjSP19438DUwighEbrV0B2Icwentbvs",
    chatId: "8960223050",
  });

  const [logs, setLogs] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"dashboard" | "sketch" | "guide">("dashboard");
  const [copied, setCopied] = useState(false);
  
  // Simulation Inputs
  const [tempSim, setTempSim] = useState(28.5);
  const [humSim, setHumSim] = useState(64);
  const [isUpdatingDht, setIsUpdatingDht] = useState(false);

  // Bot Chat Simulator Inputs
  const [telegramMsg, setTelegramMsg] = useState("");
  const [isSendingTelegram, setIsSendingTelegram] = useState(false);
  const [lastRelayChangeTime, setLastRelayChangeTime] = useState<string>("");

  // Input editing states
  const [tempSsid, setTempSsid] = useState("");
  const [tempPassword, setTempPassword] = useState("");
  const [tempBotToken, setTempBotToken] = useState("");
  const [tempChatId, setTempChatId] = useState("");
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  // Auto Scroll for Logs terminal
  const terminalEndRef = useRef<HTMLDivElement>(null);

  // Relay Alias Names for simulation customization
  const [relayAliases, setRelayAliases] = useState<string[]>([
    "Lampu Utama",
    "Kipas Angin",
    "Lampu Taman",
    "CCTV / Aux"
  ]);
  const [editingAliases, setEditingAliases] = useState(false);
  const [tempAliases, setTempAliases] = useState<string[]>([]);

  // Fetch initial data & start periodic polling to simulate physical sync
  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 1500);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs]);

  // Sync temporary state with settings once loaded
  useEffect(() => {
    setTempSsid(settings.ssid);
    setTempPassword(settings.password);
    setTempBotToken(settings.botToken);
    setTempChatId(settings.chatId);
  }, [settings]);

  const fetchStatus = async () => {
    try {
      const res = await fetch("/api/iot/status");
      const data = await res.json();
      if (data) {
        setState(data.state);
        setSettings(data.settings);
        setLogs(data.logs);
        // Sync sliders in first load
        if (loading) {
          setTempSim(data.state.temperature);
          setHumSim(data.state.humidity);
          setLoading(false);
        }
      }
    } catch (err) {
      console.error("Gagal terhubung ke API server:", err);
    }
  };

  // Turn Single Relay On/Off
  const toggleRelay = async (channel: number, currentState: boolean) => {
    try {
      const res = await fetch("/api/iot/control-relay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel, state: !currentState }),
      });
      const data = await res.json();
      if (data.success) {
        setState(data.state);
        setLastRelayChangeTime(new Date().toLocaleTimeString("id-ID"));
      }
    } catch (err) {
      console.error("Gagal toggle relay:", err);
    }
  };

  // Turn All Relays On/Off
  const controlAll = async (stateVal: boolean) => {
    try {
      const res = await fetch("/api/iot/control-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: stateVal }),
      });
      const data = await res.json();
      if (data.success) {
        setState(data.state);
        setLastRelayChangeTime(new Date().toLocaleTimeString("id-ID"));
      }
    } catch (err) {
      console.error("Gagal mengontrol semua relay:", err);
    }
  };

  // Trigger Lamp Flashing Variation
  const setVariasi = async (mode: "NONE" | "VARIASI_1" | "VARIASI_2") => {
    try {
      const res = await fetch("/api/iot/variasi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();
      if (data.success) {
        setState(data.state);
        setLastRelayChangeTime(new Date().toLocaleTimeString("id-ID"));
      }
    } catch (err) {
      console.error("Gagal set variasi lampu:", err);
    }
  };

  // Send Manual Slider readings to simulate DHT11/DHT22 sensor input
  const handleDhtSimulation = async (temperature: number, humidity: number) => {
    setIsUpdatingDht(true);
    try {
      const res = await fetch("/api/iot/dht", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ temperature, humidity }),
      });
      const data = await res.json();
      if (data.success) {
        setState(data.state);
      }
    } catch (err) {
      console.error("Gagal update sensor simulator:", err);
    } finally {
      setIsUpdatingDht(false);
    }
  };

  // Save WiFi and Telegram Configuration
  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    try {
      const res = await fetch("/api/iot/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ssid: tempSsid,
          password: tempPassword,
          botToken: tempBotToken,
          chatId: tempChatId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setSettings(data.settings);
        alert("Konfigurasi IoT berhasil diperbarui. Kode Sketch ESP8266 akan otomatis tersinkronisasi!");
      }
    } catch (err) {
      console.error("Gagal menyimpan konfigurasi:", err);
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Send a simulated text/voice command as a Telegram User
  const sendSimulatedTelegram = async (text: string) => {
    if (!text.trim()) return;
    setIsSendingTelegram(true);
    try {
      const res = await fetch("/api/iot/telegram-command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (data.success) {
        setState(data.state);
        setLogs(data.logs);
        setTelegramMsg("");
        setLastRelayChangeTime(new Date().toLocaleTimeString("id-ID"));
      }
    } catch (err) {
      console.error("Gagal memproses perintah Telegram:", err);
    } finally {
      setIsSendingTelegram(false);
    }
  };

  // Clear Terminal Logs
  const clearLogs = async () => {
    try {
      const res = await fetch("/api/iot/clear-logs", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setLogs(data.logs);
      }
    } catch (err) {
      console.error("Gagal membersihkan log:", err);
    }
  };

  // Copy Code to Clipboard with helper state
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Custom function to handle custom preset triggers simulating Indonesian Voice inputs
  const presetCommands = [
    { label: "🎙️ Tanya Suhu", cmd: "Berapa Temperatur" },
    { label: "🎙️ Tanya Kelembapan", cmd: "Berapa Kelembapan" },
    { label: "🎙️ Nyalakan Lampu 1", cmd: "Nyalakan lampu 1" },
    { label: "🎙️ Matikan Lampu 1", cmd: "Matikan lampu 1" },
    { label: "🎙️ Nyalakan Lampu Utama", cmd: "r1 on" },
    { label: "🎙️ Matikan Lampu Utama", cmd: "r1 off" },
    { label: "🎙️ Nyalakan Variasi 1", cmd: "Nyalakan Variasi 1" },
    { label: "🎙️ Nyalakan Variasi 2", cmd: "Nyalakan Variasi 2" },
    { label: "🎙️ Matikan Semua Lampu", cmd: "all off" },
  ];

  // Arduino Custom Sketch Code Output mapping
  const currentAppUrl = typeof window !== 'undefined' ? window.location.origin : "https://ais-dev-il3dhmk22vkm6abkmd3rfl-75060478055.asia-southeast1.run.app";
  const compiledSketch = generateArduinoSketch(settings, currentAppUrl);

  const startEditingAliases = () => {
    setTempAliases([...relayAliases]);
    setEditingAliases(true);
  };

  const saveAliases = () => {
    setRelayAliases([...tempAliases]);
    setEditingAliases(false);
  };

  return (
    <div className="min-h-screen bg-slate-950 font-sans text-slate-200 p-3 sm:p-6 md:p-8 selection:bg-indigo-500 selection:text-white transition-all">
      {/* Container max dynamic limit */}
      <div id="iot-layout-container" className="max-w-7xl mx-auto flex flex-col gap-6">
        
        {/* ================= HEADER SECTION ================= */}
        <header id="main-dashboard-header" className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 bg-slate-900/60 p-6 rounded-3xl border border-slate-800/80 backdrop-blur-xl">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl text-indigo-400">
              <Cpu className="w-8 h-8 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-sans">
                  IoT Smart Home Dashboard
                </h1>
                <span className="hidden sm:inline bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-[10px] px-2 py-0.5 rounded font-mono uppercase font-bold tracking-wider">
                  QUIZ PROYEK
                </span>
              </div>
              <p className="text-slate-400 text-sm mt-0.5 font-sans">
                ESP8266 Control Center &bull; Terintegrasi Telegram Bot & Client Sensor DHT
              </p>
            </div>
          </div>

          {/* Quick status indicators & Nav Switch */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-1.5 rounded-full flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
              <span className="text-emerald-400 text-xs font-mono font-medium">IoT Hub: Active</span>
            </div>
            
            <div className="bg-blue-500/10 border border-blue-500/20 px-3.5 py-1.5 rounded-full flex items-center gap-2">
              <Bot className="w-3.5 h-3.5 text-blue-400" />
              <span className="text-blue-300 text-xs font-mono uppercase font-bold">Bot: 8967299231</span>
            </div>
          </div>
        </header>

        {/* ================= NAVIGATION TABS ================= */}
        <div id="tab-navigation" className="flex bg-slate-900/40 p-1.5 rounded-2xl border border-slate-800/60 self-start">
          <button 
            id="tab-btn-dashboard"
            onClick={() => setActiveTab("dashboard")}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold tracking-wide transition-all flex items-center gap-2 ${
              activeTab === "dashboard" 
                ? "bg-indigo-600 text-white shadow-xl shadow-indigo-600/20" 
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/30"
            }`}
          >
            <Sliders className="w-4 h-4" />
            Dashboard Kontrol & Sensor
          </button>
          
          <button 
            id="tab-btn-sketch"
            onClick={() => setActiveTab("sketch")}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold tracking-wide transition-all flex items-center gap-2 ${
              activeTab === "sketch" 
                ? "bg-indigo-600 text-white shadow-xl shadow-indigo-600/20" 
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/30"
            }`}
          >
            <Code className="w-4 h-4" />
            ESP8266 Arduino Sketch C++
          </button>
          
          <button 
            id="tab-btn-guide"
            onClick={() => setActiveTab("guide")}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold tracking-wide transition-all flex items-center gap-2 ${
              activeTab === "guide" 
                ? "bg-indigo-600 text-white shadow-xl shadow-indigo-600/20" 
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/30"
            }`}
          >
            <Info className="w-4 h-4" />
            Petunjuk & Wiring
          </button>
        </div>

        {/* ================= MAIN DASHBOARD VIEWS ================= */}
        {activeTab === "dashboard" && (
          <div id="bento-grid-dashboard" className="grid grid-cols-1 md:grid-cols-12 gap-6">
            
            {/* 1. Bento Box: Temperature Widget (col-span-4) */}
            <div id="bento-card-temperature" className="md:col-span-4 bg-slate-900 border border-slate-800/90 rounded-3xl p-6 flex flex-col justify-between shadow-2xl relative overflow-hidden group hover:border-orange-500/50 transition-all duration-300">
              <div className="absolute top-0 right-0 w-32 h-32 bg-orange-600/5 rounded-full blur-[40px] pointer-events-none group-hover:bg-orange-600/15 transition-all"></div>
              
              <div className="flex justify-between items-start z-10">
                <div>
                  <span className="text-orange-400 uppercase tracking-widest text-xs font-bold font-mono">
                    SENSOR SUHU
                  </span>
                  <p className="text-xs text-slate-500 mt-0.5">DHT11/DHT22 Monitor</p>
                </div>
                <div className="p-3 bg-orange-500/10 border border-orange-500/20 text-orange-400 rounded-2xl group-hover:scale-110 transition-transform">
                  <Thermometer className="w-6 h-6" />
                </div>
              </div>

              <div className="my-8 z-10">
                <div className="flex items-baseline gap-1">
                  <span className="text-6xl sm:text-7xl font-black text-white tracking-tighter">
                    {state.temperature.toFixed(1)}
                  </span>
                  <span className="text-3xl font-extrabold text-orange-400 tracking-tight">°C</span>
                </div>
                
                {/* Visual Hot/Cold status tag */}
                <div className="mt-3 flex items-center gap-1.5">
                  <div className={`w-2 h-2 rounded-full ${state.temperature > 30 ? "bg-red-500 animate-ping" : "bg-emerald-400"}`}></div>
                  <span className="text-xs text-slate-400 font-medium">
                    {state.temperature > 30 ? "Suhu Hangat / Terdeteksi Panas" : "Suhu Ruangan Normal / Stabil"}
                  </span>
                </div>
              </div>

              {/* Slider to simulate physical DHT heat sensor changes locally */}
              <div className="mt-2 bg-slate-950/60 p-4 rounded-2xl border border-slate-800 z-10">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs text-slate-400 font-mono font-semibold flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-orange-400" />
                    Simulasi Suhu Lapangan
                  </span>
                  <span className="text-xs text-orange-400 font-mono font-bold bg-orange-500/10 px-1.5 py-0.5 rounded">
                    {tempSim.toFixed(1)}°C
                  </span>
                </div>
                <input 
                  id="sim-temperature-range"
                  type="range" 
                  min="10" 
                  max="50" 
                  step="0.5"
                  value={tempSim}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setTempSim(val);
                    handleDhtSimulation(val, humSim);
                  }}
                  className="w-full accent-orange-500 cursor-ew-resize bg-slate-800 rounded-lg h-2"
                />
                <div className="flex justify-between text-[9px] text-slate-500 font-mono mt-1">
                  <span>10°C (Dingin)</span>
                  <span>50°C (Panas)</span>
                </div>
              </div>
            </div>

            {/* 2. Bento Box: Humidity Widget (col-span-4) */}
            <div id="bento-card-humidity" className="md:col-span-4 bg-slate-900 border border-slate-800/90 rounded-3xl p-6 flex flex-col justify-between shadow-2xl relative overflow-hidden group hover:border-blue-500/50 transition-all duration-300">
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/5 rounded-full blur-[40px] pointer-events-none group-hover:bg-blue-600/15 transition-all"></div>
              
              <div className="flex justify-between items-start z-10">
                <div>
                  <span className="text-blue-400 uppercase tracking-widest text-xs font-bold font-mono">
                    KELEMBAPAN UDARA
                  </span>
                  <p className="text-xs text-slate-500 mt-0.5">DHT Sensor Air Saturation</p>
                </div>
                <div className="p-3 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-2xl group-hover:scale-110 transition-transform">
                  <Droplets className="w-6 h-6" />
                </div>
              </div>

              <div className="my-8 z-10">
                <div className="flex items-baseline gap-1">
                  <span className="text-6xl sm:text-7xl font-black text-white tracking-tighter">
                    {state.humidity.toFixed(0)}
                  </span>
                  <span className="text-3xl font-extrabold text-blue-400 tracking-tight">% RH</span>
                </div>

                <div className="mt-3 flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-blue-400"></div>
                  <span className="text-xs text-slate-400 font-medium">
                    {state.humidity > 70 ? "Kondisi Lembab Basah" : state.humidity < 40 ? "Udara Kering" : "Kelembaban Ideal Nyaman"}
                  </span>
                </div>
              </div>

              {/* Slider to simulate physical DHT humidity changes locally */}
              <div className="mt-2 bg-slate-950/60 p-4 rounded-2xl border border-slate-800 z-10">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs text-slate-400 font-mono font-semibold flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-blue-400" />
                    Simulasi Kelembapan
                  </span>
                  <span className="text-xs text-blue-400 font-mono font-bold bg-blue-500/10 px-1.5 py-0.5 rounded">
                    {humSim.toFixed(0)}%
                  </span>
                </div>
                <input 
                  id="sim-humidity-range"
                  type="range" 
                  min="20" 
                  max="95" 
                  step="1"
                  value={humSim}
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setHumSim(val);
                    handleDhtSimulation(tempSim, val);
                  }}
                  className="w-full accent-blue-500 cursor-ew-resize bg-slate-800 rounded-lg h-2"
                />
                <div className="flex justify-between text-[9px] text-slate-500 font-mono mt-1">
                  <span>20% (Kering)</span>
                  <span>95% (Basah/Hujan)</span>
                </div>
              </div>
            </div>

            {/* 3. Bento Box: Relay 4-Channel Matrix Control Widget (col-span-12 or md:col-span-4 to fit vertically) */}
            <div id="bento-card-relay" className="md:col-span-4 md:row-span-2 bg-slate-900 border border-slate-800/95 rounded-3xl p-6 flex flex-col shadow-2xl relative overflow-hidden">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <span className="text-slate-400 uppercase tracking-widest text-xs font-bold font-mono">
                    KAWAL 4-CHANNEL RELAY
                  </span>
                  <p className="text-xs text-slate-500 mt-0.5">Relay Status & Web Switch</p>
                </div>
                {state.variasiMode !== "NONE" && (
                  <span className="text-[10px] font-mono bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 px-2 py-0.5 rounded animate-pulse font-bold">
                    VARIASI AKTIF
                  </span>
                )}
              </div>

              {/* Relay Rows Matrix */}
              <div className="space-y-3.5 flex-grow">
                {state.relays.map((relayOn, idx) => {
                  const channel = idx + 1;
                  return (
                    <div 
                      key={idx} 
                      id={`relay-row-${channel}`}
                      onClick={() => toggleRelay(channel, relayOn)}
                      className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all duration-200 cursor-pointer ${
                        relayOn 
                          ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-100 shadow-lg shadow-emerald-950/40" 
                          : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900/60"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-3 h-3 rounded-full transition-all duration-300 ${
                          relayOn 
                            ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)] animate-pulse" 
                            : "bg-slate-800"
                        }`}></div>
                        <div className="flex flex-col">
                          <span className="font-mono text-[10px] text-slate-500 font-bold uppercase leading-none">
                            RELAY #{channel} {idx === 0 ? " (D0)" : idx === 1 ? " (D1)" : idx === 2 ? " (D2)" : " (D3)"}
                          </span>
                          <span className="font-bold text-sm tracking-tight mt-1 text-white">
                            {relayAliases[idx]}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-mono px-2 py-1 rounded font-black tracking-wider transition-all duration-200 ${
                          relayOn 
                            ? "bg-emerald-400 text-slate-950" 
                            : "bg-slate-800 text-slate-400"
                        }`}>
                          {relayOn ? "AKTIF" : "OFF"}
                        </span>
                        <div className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors duration-300 ${
                          relayOn ? "bg-emerald-500" : "bg-slate-800"
                        }`}>
                          <div className={`bg-white w-4 h-4 rounded-full shadow-md transform duration-300 ${
                            relayOn ? "translate-x-4" : "translate-x-0"
                          }`}></div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Alias edit button */}
              <div className="mt-3 text-right">
                {editingAliases ? (
                  <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800 text-left mt-2 flex flex-col gap-2">
                    <span className="text-xs text-slate-400 font-bold">Ubah Nama Alias Relay:</span>
                    {tempAliases.map((aliasVal, i) => (
                      <input 
                        key={i}
                        type="text"
                        value={aliasVal}
                        onChange={(e) => {
                          const updated = [...tempAliases];
                          updated[i] = e.target.value;
                          setTempAliases(updated);
                        }}
                        className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white uppercase focus:outline-none focus:border-indigo-500"
                      />
                    ))}
                    <div className="flex justify-end gap-1.5 mt-1">
                      <button 
                        onClick={() => setEditingAliases(false)}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-[10px] font-bold rounded"
                      >
                        Batal
                      </button>
                      <button 
                        onClick={saveAliases}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-[10px] font-bold text-white rounded"
                      >
                        Simpan
                      </button>
                    </div>
                  </div>
                ) : (
                  <button 
                    onClick={startEditingAliases}
                    className="text-[11px] font-semibold text-slate-500 hover:text-indigo-400 transition-colors"
                  >
                    ✏️ Ganti Label Perangkat (Kipas, TV, dll)
                  </button>
                )}
              </div>

              {/* Master Control Grid */}
              <div className="grid grid-cols-2 gap-3 mt-5 pt-4 border-t border-slate-800/80">
                <button 
                  id="btn-control-all-on"
                  onClick={() => controlAll(true)}
                  className="py-3 bg-emerald-500 text-slate-950 hover:bg-emerald-400 font-black rounded-2xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-md shadow-emerald-500/10 active:scale-95"
                >
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  MULA ALL ON
                </button>
                <button 
                  id="btn-control-all-off"
                  onClick={() => controlAll(false)}
                  className="py-3 border border-slate-700 text-white hover:bg-slate-800 font-bold rounded-2xl text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95"
                >
                  <Power className="w-3.5 h-3.5" />
                  MATIKAN SEMUA
                </button>
              </div>
            </div>

            {/* 4. Bento Box: Variations / Flashing Mode Effects Panel (col-span-8) */}
            <div id="bento-card-variations" className="md:col-span-8 bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col shadow-2xl relative overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 mb-4">
                <div>
                  <span className="text-slate-400 uppercase tracking-widest text-xs font-bold font-mono">
                    VARIASI FLIP-FLOP & POLA LAMPU
                  </span>
                  <p className="text-xs text-slate-500 mt-0.5">Ubah pola nyala 4-relay berulang, mensimulasikan millis() delay</p>
                </div>
                
                {lastRelayChangeTime && (
                  <span className="text-[10px] text-slate-500 font-mono self-start sm:self-center">
                    Update Terakhir: {lastRelayChangeTime}
                  </span>
                )}
              </div>

              {/* Lamp Variations Selection Grid Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-5">
                <button 
                  id="btn-variasi-1"
                  onClick={() => setVariasi("VARIASI_1")}
                  className={`p-4 border rounded-2xl text-left transition-all duration-200 cursor-pointer ${
                    state.variasiMode === "VARIASI_1"
                      ? "bg-indigo-500/25 border-indigo-400 text-indigo-100 shadow-xl"
                      : "bg-slate-950/60 border-slate-800 hover:border-slate-700 text-slate-300 hover:bg-slate-900/40"
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-400">
                      Variasi 1
                    </span>
                    <Play className={`w-3 h-3 ${state.variasiMode === "VARIASI_1" ? "text-indigo-400 animate-spin" : "text-slate-500"}`} />
                  </div>
                  <span className="text-sm font-black block">Lampu Berjalan</span>
                  <span className="text-[10px] text-slate-400 block mt-1 leading-normal font-sans">
                    Nyalakan Relay 1 ke 4 bergiliran bergantian setiap 1 detik. (Chase loop)
                  </span>
                </button>

                <button 
                  id="btn-variasi-2"
                  onClick={() => setVariasi("VARIASI_2")}
                  className={`p-4 border rounded-2xl text-left transition-all duration-200 cursor-pointer ${
                    state.variasiMode === "VARIASI_2"
                      ? "bg-purple-500/25 border-purple-400 text-purple-100 shadow-xl"
                      : "bg-slate-950/60 border-slate-800 hover:border-slate-700 text-slate-300 hover:bg-slate-900/40"
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-purple-400">
                      Variasi 2
                    </span>
                    <Play className={`w-3 h-3 ${state.variasiMode === "VARIASI_2" ? "text-purple-400 animate-bounce" : "text-slate-500"}`} />
                  </div>
                  <span className="text-sm font-black block">Flip-Flop Selang-Seling</span>
                  <span className="text-[10px] text-slate-400 block mt-1 leading-normal">
                    Relay 1 & 3 ON selagi Relay 2 & 4 OFF, berganti posisi bergantian setiap 1 detik.
                  </span>
                </button>

                <button 
                  id="btn-stop-variasi"
                  onClick={() => setVariasi("NONE")}
                  className={`p-4 border rounded-2xl text-left transition-all duration-200 cursor-pointer ${
                    state.variasiMode === "NONE"
                      ? "bg-slate-950 border-rose-500/50 text-rose-400"
                      : "bg-slate-950/60 border-slate-800 hover:border-rose-500/30 text-rose-300/80 hover:text-rose-300 hover:bg-rose-950/15"
                  }`}
                >
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-rose-400">
                      Reset
                    </span>
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </div>
                  <span className="text-sm font-black block">Stop Variasi</span>
                  <span className="text-[10px] text-slate-400 block mt-1 leading-normal">
                    Matikan pola hiasan otomatis & pulihkan kontrol relay manual ke status OFF semula.
                  </span>
                </button>
              </div>

              {/* Live LED Bulb flasher representation strip */}
              <div className="mb-4 bg-slate-950 p-4 rounded-2xl border border-slate-800/80">
                <span className="text-[10px] text-slate-400 uppercase tracking-widest font-mono font-bold block mb-3">Live State Visualizer:</span>
                <div className="flex items-center justify-around">
                  {state.relays.map((r, i) => (
                    <div key={i} className="flex flex-col items-center gap-1.5">
                      <div className={`relative w-12 h-12 rounded-full flex items-center justify-center border transition-all duration-300 ${
                        r 
                          ? "bg-amber-400/20 border-amber-400 text-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.6)]" 
                          : "bg-slate-900 border-slate-800 text-slate-600"
                      }`}>
                        <Sparkles className={`w-5 h-5 ${r ? "animate-pulse" : ""}`} />
                        {r && (
                          <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-amber-500"></span>
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">
                        R{i+1}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 5. Terminal Console inside Bento Variations panel */}
              <div className="mt-auto flex flex-col flex-grow">
                <div className="flex justify-between items-center mb-2.5">
                  <span className="text-xs text-slate-400 font-mono font-bold flex items-center gap-1.5">
                    <Terminal className="w-4 h-4 text-emerald-400" />
                    Console Monitor Telegram & ESP8266 Live Web Interface
                  </span>
                  <button 
                    onClick={clearLogs}
                    className="text-[10px] font-mono text-slate-500 hover:text-slate-300 hover:underline flex items-center gap-1 transition-all"
                  >
                    <RefreshCw className="w-2.5 h-2.5" /> Clear Logs
                  </button>
                </div>

                <div 
                  id="logs-terminal"
                  className="bg-black/80 rounded-2xl p-4 font-mono text-[11px] h-36 overflow-y-auto border border-slate-800/80 leading-relaxed shadow-inner flex flex-col"
                >
                  {logs.length === 0 ? (
                    <div className="text-slate-600 italic m-auto text-center">Belum ada aktivitas. Gunakan tombol kontrol atau ketik chat bot.</div>
                  ) : (
                    logs.map((log) => {
                      let senderColor = "text-slate-400";
                      let senderPrefix = "[LOG]";
                      if (log.sender === "user") {
                        senderColor = "text-blue-400";
                        senderPrefix = "👥 [TELE_USER]";
                      } else if (log.sender === "bot") {
                        senderColor = "text-indigo-400";
                        senderPrefix = "🤖 [TELE_BOT_REPLY]";
                      } else if (log.sender === "esp8266") {
                        senderColor = "text-emerald-400";
                        senderPrefix = "🔌 [ESP_NODE]";
                      }
                      
                      const t = new Date(log.timestamp).toLocaleTimeString("id-ID", { hour12: false });
                      return (
                        <div key={log.id} className="mb-1 text-slate-350">
                          <span className="text-slate-650 text-[10px] mr-1.5">[{t}]</span>
                          <span className={`${senderColor} font-bold mr-1.5`}>{senderPrefix}:</span>
                          <span className="text-slate-200 whitespace-pre-wrap">{log.text}</span>
                        </div>
                      );
                    })
                  )}
                  <div ref={terminalEndRef} />
                </div>
              </div>

            </div>

            {/* 5. Bento Frame Row: Telegram Smart Bot Agent Simulator Interface (col-span-12 or md:col-span-8) */}
            <div id="bento-card-tele-simulator" className="md:col-span-8 bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col shadow-2xl relative overflow-hidden group">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-400">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-slate-350 font-bold tracking-tight text-sm flex items-center gap-1.5">
                      Telegram Interactive Bot Simulator
                    </span>
                    <p className="text-[11px] text-slate-500 leading-none mt-1">
                      Ketikkan pesan teks, perintah C++ /start, atau klik pintasan perintah suara
                    </p>
                  </div>
                </div>

                <div className="bg-slate-950 px-3 py-1 rounded-full border border-slate-800 flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></div>
                  <span className="text-[10px] font-mono text-slate-400 font-bold">CHAT ID: {settings.chatId}</span>
                </div>
              </div>

              {/* Bot instructions box */}
              <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800/80 mb-4 text-xs text-slate-300 leading-relaxed font-sans">
                <div className="font-bold flex items-center gap-1 text-blue-400 mb-1">
                  <Volume2 className="w-3.5 h-3.5" />
                  Uji Coba Perintah Suara & Tele-Bot:
                </div>
                Anda bisa mengetik atau langsung mengklik shortcut di bawah ini untuk mensimulasikan telegram client mengirim pesan. Sistem IoT akan menguraikan perintah bahasa Indonesia, mengganti state Relay, dan merespon kembali!
              </div>

              {/* Voice presets buttons cloud */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 mb-4">
                {presetCommands.map((item, idx) => (
                  <button 
                    key={idx}
                    onClick={() => sendSimulatedTelegram(item.cmd)}
                    className="p-2 bg-slate-950 hover:bg-indigo-900/20 border border-slate-800/80 rounded-xl text-[10px] text-slate-350 font-bold hover:border-indigo-500/40 text-left transition-all hover:scale-[1.02] truncate"
                    title={`Simulasikan suara "${item.cmd}"`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Input Chat sending layout */}
              <div className="flex gap-2.5">
                <input 
                  id="telegram-simulator-input"
                  type="text"
                  placeholder="Ketik perintah di sini... (Contoh: 'Tolong nyalakan lampu 3')"
                  value={telegramMsg}
                  onChange={(e) => setTelegramMsg(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      sendSimulatedTelegram(telegramMsg);
                    }
                  }}
                  disabled={isSendingTelegram}
                  className="flex-grow bg-slate-950 border border-slate-800 text-slate-200 placeholder-slate-600 rounded-2xl px-4 py-3 text-xs focus:outline-none focus:border-indigo-500 transition-colors"
                />
                <button 
                  id="telegram-simulator-send"
                  onClick={() => sendSimulatedTelegram(telegramMsg)}
                  disabled={isSendingTelegram || !telegramMsg.trim()}
                  className="px-5 py-3 bg-indigo-600 text-white font-bold rounded-2xl text-xs hover:bg-indigo-500 flex items-center gap-1.5 transition-all active:scale-95 disabled:bg-slate-800 disabled:text-slate-500 disabled:scale-100"
                >
                  {isSendingTelegram ? "Mengirim..." : (
                    <>
                      Kirim
                      <Send className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* 6. Bento Frame Row: IoT Hardware Parameters Config (col-span-12 or md:col-span-4) */}
            <div id="bento-card-settings" className="md:col-span-4 bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col shadow-2xl relative overflow-hidden">
              <span className="text-slate-400 uppercase tracking-widest text-xs font-bold font-mono block mb-4">
                CONFIG TELEGRAM & WIFI ALAT
              </span>

              <form onSubmit={saveSettings} className="space-y-4 flex-grow flex flex-col justify-between">
                <div className="space-y-3">
                  <div>
                    <label className="block text-[10px] uppercase font-mono font-bold text-slate-400 mb-1 leading-none">WiFi SSID</label>
                    <div className="relative">
                      <input 
                        id="setting-ssid"
                        type="text" 
                        value={tempSsid} 
                        onChange={(e) => setTempSsid(e.target.value)}
                        placeholder="Contoh: Wanspt04" 
                        className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-indigo-500 font-medium"
                      />
                      <Wifi className="absolute right-3 top-2.5 w-3.5 h-3.5 text-slate-600" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-mono font-bold text-slate-400 mb-1 leading-none">WiFi Password</label>
                    <input 
                      id="setting-password"
                      type="password" 
                      value={tempPassword} 
                      onChange={(e) => setTempPassword(e.target.value)}
                      placeholder="SSID Security Password" 
                      className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-mono font-bold text-slate-400 mb-1 leading-none">Telegram Bot Token</label>
                    <input 
                      id="setting-token"
                      type="text" 
                      value={tempBotToken} 
                      onChange={(e) => setTempBotToken(e.target.value)}
                      placeholder="BOTtoken API Key" 
                      className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-[11px] px-3 py-2 rounded-xl focus:outline-none focus:border-indigo-500 font-mono text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-mono font-bold text-slate-400 mb-1 leading-none">Telegram Chat ID</label>
                    <input 
                      id="setting-chatid"
                      type="text" 
                      value={tempChatId} 
                      onChange={(e) => setTempChatId(e.target.value)}
                      placeholder="CHAT_ID Anggota/Owner" 
                      className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800 mt-4">
                  <button 
                    id="setting-save-btn"
                    type="submit"
                    disabled={isSavingSettings}
                    className="w-full py-2.5 bg-indigo-600 hover:bg-slate-100 hover:text-slate-950 text-white font-bold rounded-2xl text-xs transition-colors flex items-center justify-center gap-1.5 active:scale-95 disabled:scale-100 disabled:opacity-50"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    {isSavingSettings ? "Menyimpan..." : "Simpan & Sinkron Kode C++"}
                  </button>
                  <p className="text-[10px] text-slate-500 text-center mt-2 font-mono">
                    Parameter tersinkronisasi ke Template Sketch Arduino secara dinamis!
                  </p>
                </div>
              </form>
            </div>

          </div>
        )}

        {/* ================= VIEW: ARDUINO C++ GENERATOR SCREEN ================= */}
        {activeTab === "sketch" && (
          <div id="sketch-view" className="bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col shadow-2xl relative overflow-hidden">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-5 pb-5 border-b border-slate-800">
              <div>
                <span className="text-indigo-400 uppercase tracking-widest text-[10px] font-bold font-mono">
                  PROYEK MULTI-SYNC ESP8266 & TELEGRAM BOT
                </span>
                <h2 className="text-xl font-black text-white mt-0.5">Dinamo Arduino IDE C++ Code</h2>
                <p className="text-xs text-slate-400 leading-normal mt-1 max-w-2xl">
                  Kode ini dibuat secara dinamis disesuaikan dengan parameter (SSID, Password, Bot Token, dll) yang telah dimasukkan di tab kontrol. 
                  Kode ini mendukung kontrol suara Telegram, tombol Reply Keyboard, dan sinkronisasi real-time ganda dengan dashboard web ini.
                </p>
              </div>

              <div className="flex gap-2.5 self-stretch sm:self-center">
                <button 
                  onClick={() => copyToClipboard(compiledSketch)}
                  className="flex-1 sm:flex-none px-4 py-2.5 bg-slate-950 text-slate-200 border border-slate-700/80 hover:border-indigo-500 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all active:scale-95"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      Disalin!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-indigo-400" />
                      Salin Kode C++
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Arduino IDE Code Block View */}
            <div className="relative">
              <div className="absolute top-3 right-3 bg-slate-900/85 backdrop-blur border border-slate-800/80 text-[10px] font-mono font-bold rounded-lg px-2.5 py-1 text-slate-400 z-10 select-none">
                C++ INO (Customized)
              </div>
              <pre className="bg-black/90 rounded-2xl p-5 font-mono text-[11px] sm:text-xs text-emerald-350 leading-relaxed overflow-x-auto h-120 border border-slate-800 text-left">
                <code>{compiledSketch}</code>
              </pre>
            </div>

            {/* Instruction Footer code */}
            <div className="mt-5 bg-indigo-950/20 border border-indigo-900/30 p-4 rounded-2xl flex items-start gap-3">
              <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-300 leading-relaxed">
                <span className="font-bold text-white block mb-1">Catatan Penggunaan Arduino IDE:</span>
                Pastikan Anda menginstal pustaka yang diperlukan seperti <code className="bg-indigo-900/30 px-1 py-0.5 rounded text-indigo-300 font-bold">UniversalTelegramBot (by Brian Lough)</code>, <code className="bg-indigo-900/30 px-1 py-0.5 rounded text-indigo-300 font-bold">ArduinoJson</code>, dan <code className="bg-indigo-900/30 px-1 py-0.5 rounded text-indigo-300 font-bold">DHT-Sensor-Library</code> dari Library Manager Arduino Anda sebelum mengunggah (upload) sketch ini ke NodeMCU ESP8266.
              </div>
            </div>
          </div>
        )}

        {/* ================= VIEW: PETUNJUK WIRING & QUIZ GUIDE ================= */}
        {activeTab === "guide" && (
          <div id="guide-view" className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Left Column: Wiring & Pin Assignment Guide */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col shadow-2xl relative overflow-hidden">
              <span className="text-slate-450 uppercase tracking-widest text-[10px] font-mono font-bold block mb-2">PANDUAN ALAT DAN SKEMA</span>
              <h2 className="text-xl font-black text-white mb-4">Skema Wiring Pin NodeMCU ESP8266</h2>
              
              <div className="space-y-4">
                <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
                  <span className="font-bold text-sm text-indigo-400 flex items-center gap-1.5 mb-2">
                    <Zap className="w-4 h-4 fill-current" />
                    Koneksi Pin Relay 4-Channel:
                  </span>
                  <ul className="space-y-1.5 text-xs text-slate-300 pl-2 list-disc list-inside">
                    <li><strong className="text-white">Pin IN 1</strong> terhubung ke pin <strong className="text-white">D0 (GPIO16)</strong> ESP8266</li>
                    <li><strong className="text-white">Pin IN 2</strong> terhubung ke pin <strong className="text-white">D1 (GPIO5)</strong> ESP8266</li>
                    <li><strong className="text-white">Pin IN 3</strong> terhubung ke pin <strong className="text-white">D2 (GPIO4)</strong> ESP8266</li>
                    <li><strong className="text-white">Pin IN 4</strong> terhubung ke pin <strong className="text-white">D3 (GPIO0)</strong> ESP8266</li>
                    <li><strong className="text-white">Pin VCC</strong> ke pin <strong className="text-white">5V (VIN / 5V)</strong> ESP8266</li>
                    <li><strong className="text-white">Pin GND</strong> ke pin <strong className="text-white">GND (G)</strong> ESP8266</li>
                  </ul>
                </div>

                <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
                  <span className="font-bold text-sm text-blue-400 flex items-center gap-1.5 mb-2">
                    <Droplets className="w-4 h-4" />
                    Koneksi Pin DHT11/DHT22 Sensor:
                  </span>
                  <ul className="space-y-1.5 text-xs text-slate-300 pl-2 list-disc list-inside">
                    <li><strong className="text-white">Pin DATA/OUT</strong> terhubung ke pin <strong className="text-white">D4 (GPIO2)</strong> ESP8266</li>
                    <li><strong className="text-white">Pin VCC (+)</strong> terhubung ke pin <strong className="text-white">3.3V (3V)</strong> ESP8266</li>
                    <li><strong className="text-white">Pin GND (-)</strong> terhubung ke pin <strong className="text-white">GND (G)</strong> ESP8266</li>
                  </ul>
                </div>

                <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
                  <span className="font-bold text-sm text-amber-400 flex items-center gap-1.5 mb-1">
                    <Zap className="w-4 h-4" />
                    Koneksi Lampu Beban AC 220V:
                  </span>
                  <p className="text-[11px] text-slate-400 leading-normal pl-2">
                    Lampu dirangkai secara seri dengan pin <strong className="text-white">COM (Common)</strong> dan <strong className="text-white">NO (Normally Open)</strong> dari Relay. <strong>Gunakan kehatian-hatian penuh saat menghubungkan listrik bertegangan tinggi 220V AC!</strong>
                  </p>
                </div>
              </div>
            </div>

            {/* Right Column: Quiz Requirements checklist & Learning objectives */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between shadow-2xl relative overflow-hidden">
              <div>
                <span className="text-slate-450 uppercase tracking-widest text-[10px] font-mono font-bold block mb-2">CHECKLIST KRITERIA PENGUJIAN</span>
                <h2 className="text-xl font-black text-white mb-4">Uji Kelayakan Presentasi Quiz IoT</h2>
                
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-emerald-950/20 border border-emerald-900/30">
                    <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">✓</div>
                    <div>
                      <span className="font-bold text-xs text-slate-200">Menyala & Matikan Lampu (Telegram)</span>
                      <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">Ketik command "r1 on", "r1 off" atau gunakan custom reply menu keyboard telegram.</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-emerald-950/20 border border-emerald-900/30">
                    <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">✓</div>
                    <div>
                      <span className="font-bold text-xs text-slate-200">Membaca Suhu & Kelembaban DHT</span>
                      <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">Kirim command "/sensor" atau "dht" di Telegram, bot melaporkan suhu dalam °C dan kelembaban dalam %.</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-emerald-950/20 border border-emerald-900/30">
                    <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">✓</div>
                    <div>
                      <span className="font-bold text-xs text-slate-200">Mendukung Perintah Suara (Speech)</span>
                      <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">Menginterpretasikan bahasa lisan input suara Telegram seperti "Nyalakan Lampu", "Berapa Temperatur".</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-emerald-950/20 border border-emerald-900/30">
                    <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">✓</div>
                    <div>
                      <span className="font-bold text-xs text-slate-200">Fitur Variasi Pola 1 Dan 2</span>
                      <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">Variasi otomatis berjalan menggunakan fungsi non-blocking timing millis() tanpa merusak polling delay loop bot.</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-emerald-950/20 border border-emerald-900/30">
                    <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">✓</div>
                    <div>
                      <span className="font-bold text-xs text-slate-200">Monitoring Web Interaktif</span>
                      <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5 font-bold">Telah diselesaikan secara sempurna di halaman dashboard Bento Grid ini!</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-800 text-xs text-slate-500 text-center">
                Mata Kuliah: Sistem Komputer & Internet of Things (IoT) Proyek Quiz
              </div>
            </div>

          </div>
        )}

        {/* ================= FOOTER / STATUS BAR ================= */}
        <footer id="dashboard-footer" className="flex flex-col sm:flex-row justify-between items-center bg-slate-900/20 p-5 rounded-2xl border border-slate-800/60 text-[10px] uppercase tracking-wider text-slate-500 gap-3">
          <div className="flex justify-center items-center gap-4 flex-wrap text-center">
            <span>Target Chip: NodeMCU ESP8266 V3</span>
            <span>&bull;</span>
            <span>Library: UniversalTelegramBot V1.3.0</span>
            <span>&bull;</span>
            <span>ArduinoJson: V6</span>
          </div>
          <div className="font-mono text-center sm:text-right">
            Sistem IoT Smart Home - Quiz Mahasiswa © {new Date().getFullYear()}
          </div>
        </footer>

      </div>
    </div>
  );
}
