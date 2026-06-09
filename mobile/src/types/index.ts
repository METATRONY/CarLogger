export type MeasurementType = 'start' | 'data' | 'end';

export interface BluetoothDevice {
  id: string;
  name: string;
  identifier: string; // MAC address (Android) or UUID (iOS)
  active: number;
}

export interface AppConfig {
  collection_interval: number;  // seconds between GPS samples
  transmission_interval: number; // seconds between batch sends (0 = live)
}

export interface Measurement {
  user_id: string;
  bluetooth_device_id: string;
  timestamp: string; // ISO-8601
  latitude: number;
  longitude: number;
  measurement_type: MeasurementType;
}
