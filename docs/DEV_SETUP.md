# Development setup (Windows + Android emulator)

Expo SDK 57, React Native 0.86, TypeScript. The app uses native modules (Google Sign-In, notifications, camera), so it runs as a **development build**, not in Expo Go.

## 1. One-time setup

### Tools
- Node 20.19+ (22 is needed only for `functions/`)
- Android Studio, with the Android SDK and one emulator (AVD), for example `Pixel_7a`
- **JDK 17.** Do not use Java 24 or newer: the native (CMake) build fails with "A restricted method in java.lang.System has been called".

### Environment variables (PowerShell, run once, then open a new terminal)
```powershell
setx ANDROID_HOME "$env:LOCALAPPDATA\Android\Sdk"
setx JAVA_HOME "<path to a JDK 17>"
[Environment]::SetEnvironmentVariable("Path", [Environment]::GetEnvironmentVariable("Path","User") + ";$env:LOCALAPPDATA\Android\Sdk\platform-tools;$env:LOCALAPPDATA\Android\Sdk\emulator", "User")
```
Gradle caches a JDK 17 at `%USERPROFILE%\.gradle\jdks\eclipse_adoptium-17-amd64-windows.2` if you already built once.

Check: `adb --version`, `emulator -list-avds`, `& "$env:JAVA_HOME\bin\java" -version` (must say 17).

### Project
```powershell
npm install
copy .env.example .env.local   # then fill in the values (section 4)
```
Close and reopen VS Code after changing environment variables. Its terminals keep the old ones.

## 2. First build (slow, once)
```powershell
emulator -avd Pixel_7a          # leave this terminal open, wait for the home screen
adb devices                     # should list emulator-5554 device
npm run android                 # new terminal; builds, installs, launches
```
The first build takes 15+ minutes. Later builds take a few minutes thanks to the cache. Do not press `Ctrl+C` while it sits on `IDLE` lines.

## 3. Daily workflow
```powershell
emulator -avd Pixel_7a          # skip if already running
npx expo start --dev-client     # press "a" to open the app
```
Edit code and the app reloads on its own.

### Stop
```powershell
# Ctrl+C                        # stops the dev server
adb emu kill                    # stops the emulator
```

### Rebuild with `npm run android` only when
- you add or upgrade a package that has native code
- you change `app.json` plugins or permissions
- you run `expo prebuild --clean` or upgrade the Expo SDK
- you uninstall the app from the emulator

Changes to screens, logic, styles and Firebase calls never need a rebuild.

## 4. Environment values (`.env.local`)
| Variable | Where to get it |
|---|---|
| `EXPO_PUBLIC_FIREBASE_*` | Firebase Console > Project settings > Your apps (also mostly in `google-services.json`) |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Firebase Console > Authentication > Google > Web SDK configuration |
| `EXPO_PUBLIC_VERIHUBS_API_KEY` | Verihubs dashboard > API keys |
| `GEMINI_API_KEY` (functions only) | Google AI Studio |

## 5. Useful commands
```powershell
npm run lint                    # ESLint
npx tsc --noEmit                # type check
npx expo-doctor                 # project health check
npx expo install --check        # package versions match the SDK
adb devices                     # connected devices
adb kill-server                 # restart adb when a device shows offline
adb reverse tcp:8081 tcp:8081   # USB phone cannot reach the dev server
android\gradlew.bat --stop      # stop Gradle background processes (run in a terminal where JAVA_HOME is set)
npx expo prebuild --platform android --clean   # regenerate android/ (loses manual edits there)
```

## 6. Troubleshooting
| Error | Cause and fix |
|---|---|
| `No Android connected device found` | No emulator is running. Start it first (section 2). |
| `JAVA_HOME is not set` | Open a new terminal after `setx`, or set `$env:JAVA_HOME` for that session. |
| `A restricted method in java.lang.System has been called` on `configureCMakeDebug` | Java is too new. Switch `JAVA_HOME` to JDK 17, then run `android\gradlew.bat --stop`. |
| `adb` / `emulator` not recognized | PATH entries missing or the terminal is old. Redo section 1 and reopen the terminal. |
| Build fails after an SDK upgrade | Regenerate `android/` with the prebuild command above, then `npm run android`. |
| App cannot reach Metro on a USB phone | `adb reverse tcp:8081 tcp:8081` |

## 7. Cloud Functions (`functions/`)
Separate package with its own `package.json`, Node 22. Run `npm install` and `npm run build` inside `functions/`. `@tensorflow/tfjs-node` and `canvas` build native code, so install them on Linux/WSL or let Firebase build them on deploy.
