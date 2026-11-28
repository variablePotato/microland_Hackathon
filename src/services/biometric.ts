import { Capacitor } from '@capacitor/core';

interface BiometricResult {
  available: boolean;
  verified: boolean;
  error?: string;
}

export const biometricService = {
  async isAvailable(): Promise<boolean> {
    if (!Capacitor.isNativePlatform()) return true; // Available via simulation on web
    try {
      const { NativeBiometric } = await import('@capgo/capacitor-native-biometric');
      const result = await NativeBiometric.isAvailable();
      return result.isAvailable;
    } catch {
      return true;
    }
  },

  async verify(): Promise<BiometricResult> {
    if (!Capacitor.isNativePlatform()) {
      return { available: true, verified: true };
    }
    try {
      const { NativeBiometric } = await import('@capgo/capacitor-native-biometric');
      const available = await NativeBiometric.isAvailable();
      if (!available.isAvailable) return { available: false, verified: true };
      await NativeBiometric.verifyIdentity({
        reason: 'Verify your identity to access MediCare',
        title: 'MediCare Authentication',
        subtitle: 'Use your fingerprint to unlock',
      });
      return { available: true, verified: true };
    } catch (err) {
      return { available: true, verified: false, error: err instanceof Error ? err.message : 'Biometric verification failed' };
    }
  },
};
