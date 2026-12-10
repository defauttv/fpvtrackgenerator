import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.fpvtrackgenerator.app',
  appName: 'FPV Track Generator',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
  },
};

export default config;
