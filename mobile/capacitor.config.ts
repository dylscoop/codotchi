import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "io.github.dylscoop.codotchi",
  appName: "Codotchi",
  webDir: "www",
  plugins: {
    // Native fetch: GitHub's device-flow endpoints (github.com) have no CORS.
    CapacitorHttp: { enabled: true },
    LocalNotifications: {
      // res/drawable/ic_stat_codotchi.xml: the egg as a white status-bar silhouette.
      smallIcon: "ic_stat_codotchi",
      iconColor: "#E8A33D",
    },
  },
};

export default config;
