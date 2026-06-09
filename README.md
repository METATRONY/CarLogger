# BT Tracker

Bluetooth-triggered GPS data collection system.

## Architecture

```
Mobile App (iOS / Android)
  └─ Scans BLE continuously
  └─ Matches against backend whitelist
  └─ On connect  → POST measurement_type=start
  └─ Every N sec → POST measurement_type=data  (N = collection_interval)
  └─ On disconnect → POST measurement_type=end
  └─ Batches or sends live depending on transmission_interval

Backend (Node.js + SQLite)
  ├─ /devices        — whitelist CRUD
  ├─ /config         — collection_interval, transmission_interval
  ├─ /measurements   — data ingestion + query
  └─ WebSocket       — live measurement stream
```

## Backend Quick Start

```bash
cd backend
cp .env.example .env        # edit PORT / DB_PATH if needed
npm install
npm start                   # runs on :3000
```

### Key endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET    | /config | Get intervals |
| PATCH  | /config | Update intervals |
| GET    | /devices | List active BT devices |
| POST   | /devices | Register a new BT device |
| PATCH  | /devices/:id | Update name / deactivate |
| DELETE | /devices/:id | Hard delete |
| POST   | /measurements | Ingest 1 or N measurements |
| GET    | /measurements | Query with filters |

### Register a Bluetooth device

```bash
curl -X POST http://localhost:3000/devices \
  -H 'Content-Type: application/json' \
  -d '{"name":"Office Beacon","identifier":"AA:BB:CC:DD:EE:FF"}'
```

- **Android**: use the MAC address as `identifier`
- **iOS**: use the CoreBluetooth UUID assigned by the OS (scan once to discover it)

### Set collection / transmission intervals

```bash
# Collect GPS every 5s, send batches every 30s
curl -X PATCH http://localhost:3000/config \
  -H 'Content-Type: application/json' \
  -d '{"collection_interval":5,"transmission_interval":30}'

# Live mode (send immediately on every measurement)
curl -X PATCH http://localhost:3000/config \
  -H 'Content-Type: application/json' \
  -d '{"collection_interval":10,"transmission_interval":0}'
```

## Mobile App Quick Start

```bash
cd mobile
npm install

# iOS
cd ios && pod install && cd ..
npx react-native run-ios

# Android
npx react-native run-android
```

### First launch

1. Enter the backend server URL (e.g. `http://192.168.1.100:3000`)
2. The app auto-fetches the device whitelist and config from the backend
3. Grant Bluetooth and Location permissions when prompted
4. The app scans continuously in the background

### How matching works

The app matches a scanned BLE device if:
- Its **BLE ID** (UUID on iOS, MAC on Android) equals `identifier` in the whitelist, **or**
- Its advertised **name** equals the `name` field in the whitelist

## Measurement payload

```json
{
  "user_id": "user-abc123",
  "bluetooth_device_id": "uuid-of-whitelist-entry",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "latitude": 37.7749,
  "longitude": -122.4194,
  "measurement_type": "start" | "data" | "end"
}
```

## WebSocket live stream

Connect to `ws://your-server:3000` with Socket.io.  
The server emits a `measurement` event for every record saved.

```js
import { io } from 'socket.io-client';
const socket = io('http://localhost:3000');
socket.on('measurement', data => console.log(data));
```

## Permissions required

### iOS (Info.plist)
- `NSBluetoothAlwaysUsageDescription`
- `NSLocationAlwaysAndWhenInUseUsageDescription`
- UIBackgroundModes: `bluetooth-central`, `location`

### Android (AndroidManifest.xml)
- `BLUETOOTH_SCAN`, `BLUETOOTH_CONNECT` (API 31+)
- `ACCESS_FINE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`
- `FOREGROUND_SERVICE`
