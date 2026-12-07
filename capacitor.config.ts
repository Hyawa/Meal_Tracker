import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mealtracker.app',
  appName: 'Refeições',
  webDir: 'dist',
  backgroundColor: '#faf7f2',
  android: {
    allowMixedContent: false,
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_meal',
      iconColor: '#17715c',
    },
  },
};

export default config;
