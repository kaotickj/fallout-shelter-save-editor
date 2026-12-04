# Native platform applications

The native builds reuse the canonical web editor and its CRT terminal, catalogs, and local save operations. No separate fork of the editor code is maintained.

## Build artifacts

The [Build native applications workflow](../.github/workflows/native-builds.yml) produces:

- Windows x64: NSIS installer (unsigned).
- Linux x64: Debian .deb package and portable .tar.gz archive. Debian 13 and compatible Linux distributions are the intended targets.
- Android: universal installable debug APK, Android 8.0 (API 26) or newer with a current System WebView.

The initial native package version is 0.1.0. Artifacts are available through the workflow run for 30 days and include SHA-256 checksums. Windows unsigned installers may trigger SmartScreen. Android debug signing is suitable for testing/sideloading; a persistent release signing key is required for public distribution and future in-place upgrades. Do not publish the debug APK as a production release.

## Licenses and corresponding source

Each native bundle contains the editor's AGPL license, provenance notice, third-party notices and the complete LICENSES directory. These documents can be read locally from **About → Licenses and attribution**.

Actions download artifacts also include those notices, a source archive from the exact checked-out revision, and SOURCE.txt with the revision and source/build-guide links. Keep these files with the application when redistributing it. The source includes the editor, platform wrappers and build scripts; follow the commands below to build the matching version. Separately licensed dependencies retain their own terms.

The older v0.1.0 published preview predates this correction. Its original installer files are historical artifacts; obtain corrected builds from the workflow runs containing this change. See [NOTICE.md](../NOTICE.md) and [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) for the restored declarations and notices.

## Local builds

Desktop: Node 24 and npm. From repository root:
```sh
node scripts/stage-platform.js desktop
cd platforms/desktop
npm install --no-audit --no-fund
npm run build -- --linux --x64
# On Windows: npm run build -- --win --x64
```

Android: JDK 17, Gradle 8.9, SDK platform 35 and build-tools 35.0.0.
```sh
node scripts/stage-platform.js android
gradle --no-daemon -p platforms/android :app:assembleDebug
```

## Security and limitations

Desktop uses a local custom origin, a sandboxed Electron renderer with no Node integration, restricted requests, denied permissions, and native save dialogs. Electron 45.5.0 and electron-builder 26.18.0 are explicitly pinned; CI retains the generated npm lockfile, but a repository lockfile has not yet been committed. Linux CI disables Chromium sandbox only for its hosted smoke-test invocation; no such flag is included in the application launch configuration.

Android uses WebViewAssetLoader, native Android document pickers (Storage Access Framework), chunked text export, and no broad storage permission. The INTERNET permission supports optional radio playback. Request interception permits bundled assets and GET subresource requests to the two exact HTTPS station streams; CSP restricts those remote exceptions to media. Remote pages, scripts and save uploads remain blocked inside the editor. Explicit GitHub links, the existing FSSE documentation path, and the exact HTTPS homepages for Plagued Mods, Goodneighbor Blues and Plague Radio may open in the external browser. Both native wrappers keep these browsing destinations separate from permitted media requests. JavaScript is needed by the existing editor; the native bridge is exposed only to the restricted local content. Unsaved edits can be lost if the OS kills the process; export before closing.

The optional Radio tab offers [Goodneighbor Blues](https://goodneighborblues.com/radio-stream) (the default station) and [Plague Radio](https://metalfixradio.com/radio-stream). The only permitted stream URLs are `https://goodneighborblues.com/radio-stream` and `https://metalfixradio.com/radio-stream`. Desktop additionally requires the request to be classified as media. Both wrappers retain `connect-src 'self'`, block cleartext content and leave other remote requests restricted. Radio playback is an opt-in online feature and starts only after a user action. Save editing, generated artwork and interface sounds remain available offline; selecting another editor tab does not require reconnecting the radio.

The Android debug APK is signature-verified and inspected for embedded runtime files. A physical device/emulator test of file pickers, rotation, encrypted import/export and radio playback is still needed. Desktop smoke tests validate launch, initialization and retrieval of the bundled radio script/styles without connecting to the public station. They do not establish radio availability or actual Fallout Shelter game loading. Keep a backup of every save.

References: [Electron release schedule](https://releases.electronjs.org/schedule), [electron-builder](https://www.electron.build/), [Android Gradle plugin 8.7](https://developer.android.com/build/releases/agp-8-7-0-release-notes), [AndroidX WebKit](https://developer.android.com/jetpack/androidx/releases/webkit), and [Android local WebView content](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content).
