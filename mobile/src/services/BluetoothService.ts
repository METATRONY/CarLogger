/**
 * BluetoothService
 *
 * Scans for BLE peripherals whose identifiers match the backend-managed whitelist.
 * Calls DataCollectionService.onConnect / onDisconnect as devices appear/disappear.
 *
 * Note on identifiers:
 *   Android – uses the MAC address  (e.g. "AA:BB:CC:DD:EE:FF")
 *   iOS     – uses a system-assigned UUID per device (e.g. "12345678-1234-...")
 *             Store the iOS UUID after the first scan and use it going forward.
 */

import { BleManager, Device, State } from 'react-native-ble-plx';
import { Platform, PermissionsAndroid } from 'react-native';
import { BluetoothDevice, AppConfig } from '../types';
import { DataCollectionService } from './DataCollectionService';

type OnStatusChange = (status: string) => void;

export class BluetoothService {
  private manager = new BleManager();
  private userId: string;
  private whitelist: BluetoothDevice[] = [];
  private config: AppConfig = { collection_interval: 10, transmission_interval: 0 };

  /** deviceId (BLE UUID / MAC) → active DataCollectionService */
  private sessions = new Map<string, DataCollectionService>();
  /** deviceId → last seen time (ms) */
  private lastSeen  = new Map<string, number>();
  private scanTimer: ReturnType<typeof setInterval> | null = null;

  /** Gap (ms) before we consider a device disconnected */
  private readonly DISCONNECT_TIMEOUT = 15_000;

  private onStatusChange: OnStatusChange;

  constructor(userId: string, onStatusChange: OnStatusChange) {
    this.userId = userId;
    this.onStatusChange = onStatusChange;
  }

  async requestPermissions(): Promise<boolean> {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ]);
      return Object.values(granted).every(v => v === 'granted');
    }
    return true; // iOS permissions via Info.plist
  }

  configure(whitelist: BluetoothDevice[], config: AppConfig): void {
    this.whitelist = whitelist;
    this.config    = config;

    // Propagate config changes to active sessions
    this.sessions.forEach(svc => svc.updateConfig(config));
  }

  async start(): Promise<void> {
    const ok = await this.requestPermissions();
    if (!ok) {
      this.onStatusChange('Bluetooth/Location permissions denied');
      return;
    }

    await this.waitForBluetoothOn();
    this.onStatusChange('Scanning…');
    this.startScan();

    // Periodically check for disconnected devices
    this.scanTimer = setInterval(() => this.checkDisconnects(), 5_000);
  }

  stop(): void {
    this.manager.stopDeviceScan();
    if (this.scanTimer) { clearInterval(this.scanTimer); this.scanTimer = null; }
    this.sessions.forEach((svc, id) => {
      svc.onDisconnect();
      this.sessions.delete(id);
    });
    this.onStatusChange('Stopped');
  }

  private startScan(): void {
    this.manager.startDeviceScan(null, { allowDuplicates: true }, (error, device) => {
      if (error) {
        this.onStatusChange(`Scan error: ${error.message}`);
        // Restart scan after brief pause
        setTimeout(() => this.startScan(), 3_000);
        return;
      }
      if (device) this.handleDeviceSeen(device);
    });
  }

  private handleDeviceSeen(device: Device): void {
    const matched = this.findWhitelisted(device);
    if (!matched) return;

    const key = device.id;
    this.lastSeen.set(key, Date.now());

    if (!this.sessions.has(key)) {
      this.onStatusChange(`Connected: ${matched.name}`);
      const svc = new DataCollectionService(this.userId, matched, this.config);
      this.sessions.set(key, svc);
      svc.onConnect();
    }
  }

  private checkDisconnects(): void {
    const now = Date.now();
    this.sessions.forEach((svc, key) => {
      const seen = this.lastSeen.get(key) ?? 0;
      if (now - seen > this.DISCONNECT_TIMEOUT) {
        this.onStatusChange(`Disconnected: ${key}`);
        svc.onDisconnect();
        this.sessions.delete(key);
        this.lastSeen.delete(key);
      }
    });
  }

  private findWhitelisted(device: Device): BluetoothDevice | undefined {
    return this.whitelist.find(w =>
      // Match by BLE id (UUID on iOS, MAC on Android) OR by advertised name
      device.id === w.identifier ||
      (device.localName && device.localName === w.name) ||
      (device.name && device.name === w.name)
    );
  }

  private waitForBluetoothOn(): Promise<void> {
    return new Promise(resolve => {
      const sub = this.manager.onStateChange(state => {
        if (state === State.PoweredOn) { sub.remove(); resolve(); }
      }, true);
    });
  }
}
