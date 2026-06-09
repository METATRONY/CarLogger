import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet,
  TouchableOpacity, AppState, RefreshControl,
} from 'react-native';
import { ApiService } from '../services/ApiService';
import { BluetoothService } from '../services/BluetoothService';
import { AppConfig, BluetoothDevice } from '../types';

interface Props {
  userId: string;
}

export function HomeScreen({ userId }: Props) {
  const [status, setStatus]   = useState('Initialising…');
  const [devices, setDevices] = useState<BluetoothDevice[]>([]);
  const [config, setConfig]   = useState<AppConfig | null>(null);
  const [logs, setLogs]       = useState<string[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const btRef = useRef<BluetoothService | null>(null);

  const log = (msg: string) =>
    setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 49)]);

  const loadBackend = async () => {
    try {
      const [cfg, devs] = await Promise.all([
        ApiService.fetchConfig(),
        ApiService.fetchDevices(),
      ]);
      setConfig(cfg);
      setDevices(devs);
      btRef.current?.configure(devs, cfg);
      log(`Config: collect=${cfg.collection_interval}s tx=${cfg.transmission_interval}s`);
      log(`${devs.length} whitelisted device(s) loaded`);
      return { cfg, devs };
    } catch (e: any) {
      log(`Backend error: ${e.message}`);
      return null;
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadBackend();
    setRefreshing(false);
  };

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      await ApiService.init();
      const result = await loadBackend();
      if (!mounted || !result) return;

      const bt = new BluetoothService(userId, msg => {
        if (mounted) { setStatus(msg); log(msg); }
      });
      btRef.current = bt;
      bt.configure(result.devs, result.cfg);
      await bt.start();
    };

    init();

    // Re-fetch config/devices when app comes to foreground
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') loadBackend();
    });

    return () => {
      mounted = false;
      btRef.current?.stop();
      sub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>BT Tracker</Text>
      <Text style={styles.uid}>User: {userId}</Text>

      <View style={styles.statusBox}>
        <Text style={styles.statusLabel}>Status</Text>
        <Text style={styles.statusText}>{status}</Text>
      </View>

      {config && (
        <View style={styles.configRow}>
          <Text style={styles.configItem}>Collect every {config.collection_interval}s</Text>
          <Text style={styles.configItem}>
            {config.transmission_interval === 0
              ? 'Live transmission'
              : `Batch every ${config.transmission_interval}s`}
          </Text>
        </View>
      )}

      <Text style={styles.sectionTitle}>Watched Devices ({devices.length})</Text>
      <FlatList
        data={devices}
        keyExtractor={d => d.id}
        style={styles.list}
        renderItem={({ item }) => (
          <View style={styles.deviceRow}>
            <Text style={styles.deviceName}>{item.name}</Text>
            <Text style={styles.deviceId} numberOfLines={1}>{item.identifier}</Text>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No devices — add them in the backend.</Text>}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      />

      <Text style={styles.sectionTitle}>Activity Log</Text>
      <FlatList
        data={logs}
        keyExtractor={(_, i) => String(i)}
        style={[styles.list, styles.logList]}
        renderItem={({ item }) => <Text style={styles.logLine}>{item}</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, padding: 16, backgroundColor: '#f5f5f5' },
  heading:      { fontSize: 22, fontWeight: '700', marginBottom: 2 },
  uid:          { color: '#666', marginBottom: 12 },
  statusBox:    { backgroundColor: '#2563EB', borderRadius: 10, padding: 12, marginBottom: 12 },
  statusLabel:  { color: '#93C5FD', fontSize: 12, fontWeight: '600' },
  statusText:   { color: '#fff', fontSize: 16, fontWeight: '600', marginTop: 2 },
  configRow:    { flexDirection: 'row', gap: 12, marginBottom: 12 },
  configItem:   { flex: 1, backgroundColor: '#DBEAFE', borderRadius: 8, padding: 8,
                  fontSize: 12, color: '#1E40AF', textAlign: 'center' },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#374151', marginVertical: 6 },
  list:         { maxHeight: 160, marginBottom: 8 },
  logList:      { maxHeight: 200 },
  deviceRow:    { backgroundColor: '#fff', borderRadius: 8, padding: 10, marginBottom: 6 },
  deviceName:   { fontSize: 14, fontWeight: '600' },
  deviceId:     { fontSize: 11, color: '#9CA3AF', marginTop: 2 },
  empty:        { color: '#9CA3AF', fontStyle: 'italic', padding: 8 },
  logLine:      { fontSize: 11, color: '#374151', paddingVertical: 2,
                  fontFamily: 'Courier New', borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: '#E5E7EB' },
});
