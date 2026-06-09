import AsyncStorage from '@react-native-async-storage/async-storage';
import { io, Socket } from 'socket.io-client';
import { AppConfig, BluetoothDevice, Measurement } from '../types';

const BASE_URL_KEY = 'api_base_url';
const DEFAULT_URL  = 'http://localhost:3000';

export class ApiService {
  private static baseUrl: string = DEFAULT_URL;
  private static socket: Socket | null = null;

  static async init(): Promise<void> {
    const stored = await AsyncStorage.getItem(BASE_URL_KEY);
    if (stored) ApiService.baseUrl = stored;
  }

  static async setBaseUrl(url: string): Promise<void> {
    ApiService.baseUrl = url;
    await AsyncStorage.setItem(BASE_URL_KEY, url);
    ApiService.disconnectSocket();
  }

  static getBaseUrl(): string {
    return ApiService.baseUrl;
  }

  // ── Config ────────────────────────────────────────────────────────────────

  static async fetchConfig(): Promise<AppConfig> {
    const res = await fetch(`${ApiService.baseUrl}/config`);
    if (!res.ok) throw new Error(`Config fetch failed: ${res.status}`);
    return res.json();
  }

  // ── Devices ───────────────────────────────────────────────────────────────

  static async fetchDevices(): Promise<BluetoothDevice[]> {
    const res = await fetch(`${ApiService.baseUrl}/devices`);
    if (!res.ok) throw new Error(`Devices fetch failed: ${res.status}`);
    return res.json();
  }

  // ── Measurements ──────────────────────────────────────────────────────────

  /** Send a single measurement or a batch immediately via HTTP. */
  static async postMeasurements(data: Measurement | Measurement[]): Promise<void> {
    const body = Array.isArray(data) ? data : [data];
    const res = await fetch(`${ApiService.baseUrl}/measurements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`POST /measurements failed ${res.status}: ${text}`);
    }
  }

  // ── WebSocket (live mode) ─────────────────────────────────────────────────

  static connectSocket(): Socket {
    if (ApiService.socket?.connected) return ApiService.socket;

    ApiService.socket = io(ApiService.baseUrl, {
      transports: ['websocket'],
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
    });

    return ApiService.socket;
  }

  /** Emit a measurement event over the WebSocket (live mode). */
  static emitMeasurement(measurement: Measurement): void {
    if (!ApiService.socket?.connected) {
      ApiService.connectSocket();
    }
    ApiService.socket!.emit('measurement_from_device', measurement);
  }

  static disconnectSocket(): void {
    ApiService.socket?.disconnect();
    ApiService.socket = null;
  }
}
