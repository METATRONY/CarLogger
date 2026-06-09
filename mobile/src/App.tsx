import React, { useEffect, useState } from 'react';
import { SafeAreaView, StatusBar, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SettingsScreen } from './screens/SettingsScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ApiService } from './services/ApiService';
import { LocationService } from './services/LocationService';

const USER_ID_KEY = 'user_id';

export default function App() {
  const [ready, setReady]   = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      await ApiService.init();
      await LocationService.requestPermission();
      const uid = await AsyncStorage.getItem(USER_ID_KEY);
      setUserId(uid);
      setReady(true);
    })();
  }, []);

  const handleSetup = async (uid: string) => {
    await AsyncStorage.setItem(USER_ID_KEY, uid);
    setUserId(uid);
  };

  if (!ready) return null;

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f5f5" />
      {userId
        ? <HomeScreen userId={userId} />
        : <SettingsScreen onSave={() => handleSetup('user-' + Date.now())} />
      }
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f5f5f5' },
});
