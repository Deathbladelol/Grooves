# Ironwood Duels for Android

A small WebView app that runs `../ironwood-duels/index.html` offline, full screen and in landscape.

## How updates work

1. Push a change to `ironwood-duels/` or `android/` on `main` (or the development branch).
2. The **Android release** workflow builds a signed APK and publishes it as a GitHub Release tagged `v<versionCode>`.
3. On launch (at most every 6 hours), or from **Settings > Check for updates**, the app reads the latest release. If its number is higher, it offers to download and install it. Progress, crowns and your champion are kept.

## One-time setup

Add two repository secrets under **Settings > Secrets and variables > Actions**:

- `IW_KEYSTORE_B64`: the signing keystore, base64 encoded
- `IW_KEYSTORE_PASSWORD`: its password

Every release must be signed with the same keystore, or Android will refuse to install it over the previous version. Keep a backup of the keystore; never commit it.

## Building locally

```
export IW_KEYSTORE=/path/to/ironwood.jks IW_KEYSTORE_PASSWORD=...
./gradlew assembleRelease -PversionCode=1
```

Online play needs the Claude version of the game; everything else works offline in the app.
