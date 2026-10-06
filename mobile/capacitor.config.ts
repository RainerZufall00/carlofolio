import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'de.carlofolio.app',
  appName: 'CarloFolio',
  webDir: 'dist',
  plugins: {
    // Routes fetch() through the native HTTP stack: no CORS, so Yahoo is reachable without a server.
    CapacitorHttp: { enabled: true },
  },
};

export default config;
