import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.medicare.app',
  appName: 'MediCare',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#0ea5e9',
      showSpinner: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_pill',
      iconColor: '#0ea5e9',
    },
  },
};

export default config;
