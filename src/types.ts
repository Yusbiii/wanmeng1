export interface RobotState {
  relays: [boolean, boolean, boolean, boolean];
  temperature: number;
  humidity: number;
  variasiMode: 'NONE' | 'VARIASI_1' | 'VARIASI_2';
  lastUpdated: string;
  deviceConnected: boolean;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot' | 'esp8266';
  text: string;
  timestamp: string;
}

export interface IoTSettings {
  ssid: string;
  password: string;
  botToken: string;
  chatId: string;
}
