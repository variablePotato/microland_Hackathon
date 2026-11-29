import { Capacitor } from '@capacitor/core';

export const MEDICINE_REMINDER_CHANNEL_ID = 'medicine-reminders';

const ROOT_EXIT_ROUTES = new Set([
  '/',
  '/patient',
  '/patient/',
  '/caregiver',
  '/caregiver/',
  '/patient/login',
  '/caregiver/login',
]);

export function isNativeMobile(): boolean {
  return Capacitor.isNativePlatform();
}

export async function syncNativeStatusBar(resolvedTheme: 'light' | 'dark'): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setStyle({
      style: resolvedTheme === 'dark' ? Style.Dark : Style.Light,
    });
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({
        color: resolvedTheme === 'dark' ? '#0c0a09' : '#ffffff',
      });
    }
  } catch (err) {
    console.warn('StatusBar sync skipped:', err);
  }
}

export async function ensureNotificationChannel(): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.createChannel({
      id: MEDICINE_REMINDER_CHANNEL_ID,
      name: 'Medicine Reminders',
      description: 'Daily scheduled medication alerts and follow-up reminders',
      importance: 5,
      visibility: 1,
      vibration: true,
      lights: true,
    });
  } catch (err) {
    console.warn('Notification channel creation skipped:', err);
  }
}

export interface CapacitorShellOptions {
  getCurrentPath: () => string;
  onNavigateBack: () => void;
  onNotificationTap?: (extra: Record<string, unknown>) => void;
  onAppResume?: () => void;
}

/**
 * Initializes native mobile lifecycle handlers (SplashScreen, StatusBar,
 * Android notification channel + tap routing, hardware back button, and resume sync).
 * Safely no-ops on web browsers.
 */
export function initCapacitorShell(options: CapacitorShellOptions): () => void {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  let disposed = false;
  const handles: Array<{ remove: () => Promise<void> }> = [];

  (async () => {
    try {
      const { SplashScreen } = await import('@capacitor/splash-screen');
      await SplashScreen.hide();
    } catch {}

    await ensureNotificationChannel();

    try {
      const { App } = await import('@capacitor/app');
      if (!disposed) {
        const backHandle = await App.addListener('backButton', ({ canGoBack }) => {
          const currentPath = options.getCurrentPath();
          if (ROOT_EXIT_ROUTES.has(currentPath) || !canGoBack) {
            App.minimizeApp().catch(() => App.exitApp());
          } else {
            options.onNavigateBack();
          }
        });
        handles.push(backHandle);

        const stateHandle = await App.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            window.dispatchEvent(new CustomEvent('medicare:data-updated'));
            options.onAppResume?.();
          }
        });
        handles.push(stateHandle);
      }
    } catch (err) {
      console.warn('Capacitor App listener setup skipped:', err);
    }

    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      if (!disposed) {
        const tapHandle = await LocalNotifications.addListener(
          'localNotificationActionPerformed',
          (event) => {
            const extra = (event.notification?.extra || {}) as Record<string, unknown>;
            window.dispatchEvent(new CustomEvent('medicare:data-updated'));
            options.onNotificationTap?.(extra);
          }
        );
        handles.push(tapHandle);
      }
    } catch (err) {
      console.warn('LocalNotifications listener setup skipped:', err);
    }
  })();

  return () => {
    disposed = true;
    for (const handle of handles) {
      handle.remove().catch(() => {});
    }
  };
}
