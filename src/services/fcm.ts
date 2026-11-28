import { Capacitor } from '@capacitor/core';
import { supabase } from './supabase';

export const fcmService = {
  async registerDevice(userId: string): Promise<string | null> {
    if (!Capacitor.isNativePlatform()) {
      return null;
    }

    try {
      const { FirebaseMessaging } = await import('@capacitor-firebase/messaging');
      const perm = await FirebaseMessaging.requestPermissions();
      if (perm.receive !== 'granted') return null;

      const { token } = await FirebaseMessaging.getToken();
      if (token) {
        await supabase.from('device_tokens').upsert(
          { user_id: userId, platform: 'android', fcm_token: token },
          { onConflict: 'user_id,fcm_token' }
        );
      }
      return token || null;
    } catch (err) {
      console.warn('FCM registration skipped:', err);
      return null;
    }
  },
};
