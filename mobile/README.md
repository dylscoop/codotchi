# Codotchi mobile

The Codotchi phone app, built with Capacitor from the same game engine
(`packages/core`) and webview (`vscode/media`) as the IDE extensions. Android is
in beta; iOS comes later.

- **Try it on your phone:** see [BETA_TESTING.md](BETA_TESTING.md).
- **Plan and roadmap:** [developer_notes/MOBILE_PLAN.md](../developer_notes/MOBILE_PLAN.md).

## Develop

```bash
npm install
npm run build      # sync core, copy the webview into www/, bundle the host
npm run serve      # http://localhost:8100 (use Chrome's device toolbar)
npm test           # build, then the build and host tests
npm run typecheck
```

With Android Studio installed (SDK, JDK 21):

```bash
npm run android    # build + npx cap sync android
npx cap run android
```

Without it, run `.github/workflows/mobile-android.yml` on GitHub (manual only;
pushes don't build). It builds the APK and publishes it as a private draft
release, version `1.1.<build>` (see `BETA_TESTING.md` and the
`mobile-beta-release` skill).

## How it fits together

```text
vscode/media/*  ──copy──▶  www/ (index.html from sidebar.html)
                             hostShim.js → sidebar.js → host.js
packages/core/src ──sync──▶ src/*.ts ──esbuild──▶ www/host.js
                             (MobileHost: storage, catch-up, ticker, router)
```

The webview posts commands through `hostShim.js` to `window.__codotchiSend`.
`MobileHost` runs them through the shared `routeCommand`, saves to Capacitor
Preferences, and posts the shared `buildStateUpdate` message back.
