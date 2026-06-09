import Geolocation from '@react-native-community/geolocation';
import { Platform, PermissionsAndroid } from 'react-native';

export interface Coords {
  latitude: number;
  longitude: number;
}

export class LocationService {
  static async requestPermission(): Promise<boolean> {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION,
      ]);
      return (
        granted['android.permission.ACCESS_FINE_LOCATION'] === 'granted' &&
        granted['android.permission.ACCESS_BACKGROUND_LOCATION'] === 'granted'
      );
    }
    // iOS: handled in Info.plist — Geolocation will trigger the system prompt
    return true;
  }

  static getCurrentPosition(): Promise<Coords> {
    return new Promise((resolve, reject) => {
      Geolocation.getCurrentPosition(
        pos => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        err => reject(err),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 },
      );
    });
  }
}
