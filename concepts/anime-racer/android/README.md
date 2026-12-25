# Groove Line for Android

A small app that holds the whole game, so it needs no connection and asks for no internet access. Android 10 or newer.

- `web/pack.mjs` copies the game from the folder above into the app, with three.js and the fonts beside it. The build runs it by itself.
- `web/app.js` joins the game to the phone: pictures go to Pictures/Groove Line, clips to Movies/Groove Line, backups to Download/Groove Line, and the back button works like Escape.
- `MainActivity.java` shows it full screen.
- `Pads.java` reads game controllers, passes them to the game and runs their vibration motors.

## Test

`gradle :app:testDebugUnitTest` sends made-up controllers through the app on a computer, as Android 10 and Android 15. The first run downloads both.

## Build

Needs Node, Java 17 or newer, Gradle 8.11 or newer and the Android SDK (`ANDROID_HOME`).

```
cd web && npm install && cd ..
gradle :app:assembleRelease -PgrooveKeystore=/path/grooveline.jks -PgroovePassword=...
```

The app lands in `app/build/outputs/apk/release/`. Raise `versionCode` in `app/build.gradle` for each update.
An update only installs over the old one if it is signed with the same key, so keep the key safe and never put it in this repository.
