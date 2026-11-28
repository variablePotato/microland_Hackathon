import { Capacitor } from '@capacitor/core';

interface BiometricResult {
  available: boolean;
  verified: boolean;
  error?: string;
}

export const biometricService = {
  async isAvailable(): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) {
      // Native biometric hardware plugin is only available in Capacitor native builds
      return false;
    }
    try {
      const { NativeBiometric } = await import('@capgo/capacitor-native-biometric');
      const result = await NativeBiometric.isAvailable();
      return Boolean(result.isAvailable);
    } catch {
      return false;
    }
  },

  async verify(): Promise<BiometricResult> {
    if (!Capacitor.isNativePlatform()) {
      return {
        available: false,
        verified: false,
        error: 'Biometric hardware is unavailable in the web browser. Please verify using your password.',
      };
    }

    try {
      const { NativeBiometric } = await import('@capgo/capacitor-native-biometric');
      const available = await NativeBiometric.isAvailable();
      if (!available.isAvailable) {
        return {
          available: false,
          verified: false,
          error: 'No biometric credentials are enrolled on this device. Please verify using your password.',
        };
      }

      await NativeBiometric.verifyIdentity({
        reason: 'Verify your identity to unlock MediCare',
        title: 'MediCare Authentication',
        subtitle: 'Use your fingerprint to unlock your session',
      });
      return { available: true, verified: true };
    } catch (err) {
      return {
        available: true,
        verified: false,
        error: err instanceof Error ? err.message : 'Biometric verification failed or was cancelled.',
      };
    }
  },
};
