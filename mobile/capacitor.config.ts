import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "io.github.dylscoop.codotchi",
  appName: "Codotchi",
  webDir: "www",
  // The webview's colour before the page paints (sidebar.css body background), so there's no white flash.
  backgroundColor: "#1e1e1e",
  plugins: {
    // The app is always dark, so the status bar and gesture bar get light icons
    // whatever the phone's own theme is. The page draws under both bars
    // (viewport-fit=cover) and pads itself with env(safe-area-inset-*).
    SystemBars: { style: "DARK" },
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
