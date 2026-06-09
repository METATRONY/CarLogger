import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ScrollView, Alert,
} from 'react-native';
import { ApiService } from '../services/ApiService';

interface Props {
  onSave: () => void;
}

export function SettingsScreen({ onSave }: Props) {
  const [url, setUrl] = useState(ApiService.getBaseUrl());
  const [userId, setUserId] = useState('');

  const save = async () => {
    if (!url.trim()) { Alert.alert('Error', 'Server URL is required'); return; }
    if (!userId.trim()) { Alert.alert('Error', 'User ID is required'); return; }
    await ApiService.setBaseUrl(url.trim());
    onSave();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>BT Tracker Setup</Text>

      <Text style={styles.label}>Backend Server URL</Text>
      <TextInput
        style={styles.input}
        value={url}
        onChangeText={setUrl}
        placeholder="http://192.168.1.x:3000"
        autoCapitalize="none"
        keyboardType="url"
      />

      <Text style={styles.label}>User ID</Text>
      <TextInput
        style={styles.input}
        value={userId}
        onChangeText={setUserId}
        placeholder="your-user-id"
        autoCapitalize="none"
      />

      <TouchableOpacity style={styles.button} onPress={save}>
        <Text style={styles.buttonText}>Save & Connect</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:  { flexGrow: 1, padding: 24, justifyContent: 'center', backgroundColor: '#f5f5f5' },
  title:      { fontSize: 24, fontWeight: '700', marginBottom: 32, textAlign: 'center' },
  label:      { fontSize: 14, fontWeight: '600', marginBottom: 6, color: '#333' },
  input:      { backgroundColor: '#fff', borderRadius: 8, padding: 12, marginBottom: 20,
                fontSize: 15, borderWidth: 1, borderColor: '#ddd' },
  button:     { backgroundColor: '#2563EB', borderRadius: 10, padding: 16, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
