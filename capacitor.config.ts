import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cronobeat.app',
  appName: 'CronoBeat',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
  },
};

export default config;
