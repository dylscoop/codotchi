# pycharm/src/main/resources/META-INF/

Plugin descriptor, icons and licence packaged into the JetBrains plugin jar.

## Files

- `plugin.xml` — plugin descriptor: id `com.codotchi.pycharm-codotchi`, version, HTML `<description>`, services, tool window, status widget, settings page, notification groups, actions, project listeners.
- `codotchi-jcef.xml` — intentionally empty descriptor for the optional `com.intellij.modules.jcef` dependency so JCEF classes are visible to the plugin.
- `pluginIcon.svg` / `pluginIcon_dark.svg` — Marketplace and plugin-manager icon (light / dark).
- `codotchi_icon.svg` / `codotchi_icon_dark.svg` — tool-window icon (`icon="/META-INF/codotchi_icon.svg"` in plugin.xml); the `_dark` variant is picked automatically.
- `icon_128.png` — 128 px raster icon; not referenced from plugin.xml or Kotlin (VS Code uses its own copy in vscode/media).
- `LICENSE.md` — MIT licence bundled with the plugin.

## Notes for agents

- `<description>` must stay in sync with `pycharm/README.md` prose in the same commit (pycharm-docs-parity skill).
- `<version>` must match `version` in `pycharm/build.gradle.kts`; bump both on release.
- Every new Kotlin action, service, listener or notification group must be registered here or it never loads.
- The webview is not stored in resources: `webview/` is copied from `vscode/media` at build time by `processResources` and gitignored; never recreate `src/main/resources/webview/`.
