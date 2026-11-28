<<<<<<< HEAD
// ============================================================
// Biometric Authentication Service
// Native BiometricPrompt (Android) / LocalAuthentication (iOS)
// + WebAuthn platform authenticator where supported
// + Explicit PIN/Password fallback (never auto-bypasses!)
// ============================================================
import { Capacitor } from '@capacitor/core';

export interface BiometricAvailability {
  available: boolean;
  method: 'native' | 'webauthn' | 'none';
  biometryType?: string;
  reason?: string;
}

export interface BiometricResult {
  available: boolean;
  verified: boolean;
  method: 'native' | 'webauthn' | 'pin';
  error?: string;
}

const WEBAUTHN_CRED_KEY = 'medicare_webauthn_cred_id';

export async function hashPin(pin: string, userId: string): Promise<string> {
  const data = new TextEncoder().encode(`${userId}:${pin}:medicare-pin-v1`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const biometricService = {
  async checkAvailability(): Promise<BiometricAvailability> {
    if (Capacitor.isNativePlatform()) {
      try {
        const { NativeBiometric } = await import('@capgo/capacitor-native-biometric');
        const result = await NativeBiometric.isAvailable();
        return {
          available: result.isAvailable,
          method: result.isAvailable ? 'native' : 'none',
          biometryType: String(result.biometryType || 'biometric'),
          reason: result.isAvailable ? undefined : 'No biometric enrolled on this device.',
        };
      } catch (err) {
        return {
          available: false,
          method: 'none',
          reason: err instanceof Error ? err.message : 'Native biometric plugin unavailable.',
        };
      }
    }

    if (
      typeof window !== 'undefined' &&
      window.PublicKeyCredential &&
      typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
    ) {
      try {
        const platformOk = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
        if (platformOk) {
          return { available: true, method: 'webauthn', biometryType: 'Platform Authenticator' };
        }
      } catch {}
    }

    return {
      available: false,
      method: 'none',
      reason: 'Device biometrics are not supported in this browser. Please use your PIN or password.',
    };
  },

  async enrollWebAuthn(userId: string, displayName: string): Promise<boolean> {
    if (Capacitor.isNativePlatform()) return true;
    const avail = await this.checkAvailability();
    if (!avail.available || avail.method !== 'webauthn') return false;

    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const userIdBytes = new TextEncoder().encode(userId);
      const cred = (await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'MediCare Companion' },
          user: {
            id: userIdBytes,
            name: displayName || userId,
            displayName: displayName || 'MediCare User',
          },
          pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
          },
          timeout: 60000,
        },
      })) as PublicKeyCredential | null;

      if (cred) {
        const rawIdB64 = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
        localStorage.setItem(`${WEBAUTHN_CRED_KEY}:${userId}`, rawIdB64);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },

  async verify(options?: {
    reason?: string;
    title?: string;
    userId?: string;
  }): Promise<BiometricResult> {
    if (Capacitor.isNativePlatform()) {
      try {
        const { NativeBiometric } = await import('@capgo/capacitor-native-biometric');
        const avail = await NativeBiometric.isAvailable();
        if (!avail.isAvailable) {
          return {
            available: false,
            verified: false,
            method: 'native',
            error: 'Biometric hardware not enrolled or unavailable. Use PIN fallback.',
          };
        }

        await NativeBiometric.verifyIdentity({
          reason: options?.reason || 'Verify your identity to access MediCare',
          title: options?.title || 'MediCare Biometric Check',
          subtitle: 'Confirm with fingerprint or Face ID',
          useFallback: true,
        });

        return { available: true, verified: true, method: 'native' };
      } catch (err) {
        return {
          available: true,
          verified: false,
          method: 'native',
          error: err instanceof Error ? err.message : 'Biometric authentication cancelled or failed.',
        };
      }
    }

    // Browser WebAuthn platform authenticator (Windows Hello / Touch ID / Android WebAuthn)
    const avail = await this.checkAvailability();
    if (avail.available && avail.method === 'webauthn' && options?.userId) {
      const storedCred = localStorage.getItem(`${WEBAUTHN_CRED_KEY}:${options.userId}`);
      if (storedCred) {
        try {
          const credBytes = Uint8Array.from(atob(storedCred), (c) => c.charCodeAt(0));
          const assertion = await navigator.credentials.get({
            publicKey: {
              challenge: crypto.getRandomValues(new Uint8Array(32)),
              allowCredentials: [{ id: credBytes, type: 'public-key' }],
              userVerification: 'required',
              timeout: 60000,
            },
          });
          if (assertion) {
            return { available: true, verified: true, method: 'webauthn' };
          }
        } catch (err) {
          return {
            available: true,
            verified: false,
            method: 'webauthn',
            error: err instanceof Error ? err.message : 'Device biometric check failed. Use your PIN.',
          };
        }
      }
    }

    // Never simulate biometric success! Require explicit PIN/password fallback when native/WebAuthn is unavailable.
    return {
      available: false,
      verified: false,
      method: 'pin',
      error: 'Native device biometrics unavailable in this browser session. Please verify using your PIN or password.',
    };
  },

  async verifyPin(pin: string, userId: string, expectedHash?: string): Promise<boolean> {
    if (!pin || pin.length < 4) return false;
    const localStored = localStorage.getItem(`medicare_pin_hash:${userId}`);
    const targetHash = expectedHash || localStored;
    if (!targetHash) return false;
    const computed = await hashPin(pin, userId);
    return computed === targetHash;
  },

  async savePin(pin: string, userId: string): Promise<string> {
    const computed = await hashPin(pin, userId);
    localStorage.setItem(`medicare_pin_hash:${userId}`, computed);
    return computed;
=======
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
>>>>>>> origin/production
  },
};
