/**
 * DataCollectionService
 *
 * Responsibilities:
 *  - Maintain a pending measurement queue.
 *  - On BT connect:  emit/queue a 'start' measurement.
 *  - Every N seconds: emit/queue a 'data' measurement (N = collection_interval).
 *  - On BT disconnect: emit/queue an 'end' measurement.
 *  - If transmission_interval > 0, flush the queue on that cadence via HTTP.
 *  - If transmission_interval === 0, send every measurement immediately via WebSocket.
 */

import { ApiService } from './ApiService';
import { LocationService } from './LocationService';
import { AppConfig, BluetoothDevice, Measurement, MeasurementType } from '../types';

export class DataCollectionService {
  private userId: string;
  private device: BluetoothDevice;
  private config: AppConfig;

  private collectionTimer: ReturnType<typeof setInterval> | null = null;
  private transmissionTimer: ReturnType<typeof setInterval> | null = null;
  private queue: Measurement[] = [];
  private active = false;

  constructor(userId: string, device: BluetoothDevice, config: AppConfig) {
    this.userId = userId;
    this.device = device;
    this.config = config;
  }

  async onConnect(): Promise<void> {
    if (this.active) return;
    this.active = true;

    await this.record('start');
    this.startCollecting();
    this.startTransmitting();
  }

  async onDisconnect(): Promise<void> {
    if (!this.active) return;
    this.active = false;

    this.stopCollecting();
    await this.record('end');
    await this.flush(); // always flush remaining queue on disconnect
    this.stopTransmitting();
  }

  updateConfig(config: AppConfig): void {
    this.config = config;
    if (this.active) {
      this.stopCollecting();
      this.stopTransmitting();
      this.startCollecting();
      this.startTransmitting();
    }
  }

  private startCollecting(): void {
    const intervalMs = (this.config.collection_interval || 10) * 1000;
    this.collectionTimer = setInterval(() => this.record('data'), intervalMs);
  }

  private stopCollecting(): void {
    if (this.collectionTimer !== null) {
      clearInterval(this.collectionTimer);
      this.collectionTimer = null;
    }
  }

  private startTransmitting(): void {
    const tx = this.config.transmission_interval;
    if (tx === 0) return; // live mode — no batch timer needed

    const intervalMs = tx * 1000;
    this.transmissionTimer = setInterval(() => this.flush(), intervalMs);
  }

  private stopTransmitting(): void {
    if (this.transmissionTimer !== null) {
      clearInterval(this.transmissionTimer);
      this.transmissionTimer = null;
    }
  }

  private async record(type: MeasurementType): Promise<void> {
    let coords = { latitude: 0, longitude: 0 };
    try {
      coords = await LocationService.getCurrentPosition();
    } catch {
      // If location fails, record (0,0) rather than dropping the measurement
    }

    const measurement: Measurement = {
      user_id:              this.userId,
      bluetooth_device_id:  this.device.id,
      timestamp:            new Date().toISOString(),
      latitude:             coords.latitude,
      longitude:            coords.longitude,
      measurement_type:     type,
    };

    if (this.config.transmission_interval === 0) {
      // Live: send immediately via HTTP POST (reliable) or WebSocket
      try {
        await ApiService.postMeasurements(measurement);
      } catch {
        this.queue.push(measurement); // fall back to queue if offline
      }
    } else {
      this.queue.push(measurement);
    }
  }

  private async flush(): Promise<void> {
    if (this.queue.length === 0) return;
    const batch = this.queue.splice(0);
    try {
      await ApiService.postMeasurements(batch);
    } catch {
      // Re-enqueue on failure so data isn't lost
      this.queue.unshift(...batch);
    }
  }
}
