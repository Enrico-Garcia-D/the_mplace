# Debug findings

Audit of the app and Cloud Functions, 2026-12-18. Source: code read, `npm audit`, lint, type check, bundle export, emulator run. Statuses: **Open**, **Fixed (verified)**, **Won't fix**.

## Summary

| ID | Severity | Area | Status |
|---|---|---|---|
| F-001 | High | Verification state written by the client | Open |
| F-002 | High | `matchFaces` fetches a client-supplied URL (SSRF) | Open |
| F-003 | Medium | No size limits on function inputs | Open |
| F-004 | Medium | Error details can include stack traces | Open |
| F-005 | Medium | Gemini key in URL, no rate limit | Open |
| F-006 | Medium | Client writes into other users' notifications | Open |
| F-007 | High (until reviewed) | Firestore and Storage rules not in the repo | Open |
| F-008 | Low | Unguarded `console.log` with user data | Open |
| F-009 | Medium | `npm audit`: 7 high, 6 moderate | Open |
| F-010 | Low | `google-services.json` tracked | Open |
| F-011 | Medium | Unbounded Firestore listeners and queries | Fixed (verified) |
| F-012 | Medium | Install, lint and config errors | Fixed (verified) |

## F-001: Verification state is written by the client
- **Severity:** High. **Area:** verification. **Status:** Open.
- **Location:** `app/screens/IDUploadScreen.tsx` (~lines 199 to 204).
- **Evidence:** the screen writes `idPhotoURLFront`, `idPhotoURLBack`, `selfieCompleted: true` and `status: "unverified"` directly to the user document.
- **Root cause:** the client decides its own verification data. With permissive rules a user can set `status: "verified"`.
- **Fix:** a Cloud Function sets `status` after the face match; rules reject client writes to `status` and other protected fields.
- **Verification:** with a test account, a direct write of `status: "verified"` is denied by the rules.

## F-002: `matchFaces` fetches a client-supplied URL
- **Severity:** High. **Area:** `functions/src/matchFaces.ts`. **Status:** Open.
- **Evidence:** `downloadToTemp` downloads `idFaceUrl` from the request with no host check or size limit, and logs the URL.
- **Root cause:** input trusted as-is.
- **Fix:** accept only this project's Storage URLs (or a Storage path read with the Admin SDK), cap the download size, do not log URLs.
- **Verification:** a request with another host is rejected.

## F-003: No size limits on function inputs
- **Severity:** Medium. **Area:** `matchFaces` (`selfieBase64`), `geminiAssist` (`prompt`, `imageBase64`). **Status:** Open.
- **Fix:** reject inputs over a fixed length with `invalid-argument`.

## F-004: Error details can include stack traces
- **Severity:** Medium. **Area:** functions error handling. **Status:** Open.
- **Evidence:** `HttpsError` details carry the stack and original error when `NODE_ENV !== "production"`.
- **Fix:** return a short code and message; log details server-side only.

## F-005: Gemini key in the URL, no rate limit
- **Severity:** Medium. **Area:** `geminiAssist`. **Status:** Open.
- **Evidence:** key sent as `?key=`; no per-user limit, App Check or `maxInstances`.
- **Fix:** send the key in a header, require auth, set `maxInstances`, add a per-user limit.

## F-006: Client writes into other users' notifications
- **Severity:** Medium. **Area:** `services/notificationService.ts`. **Status:** Open.
- **Evidence:** the client reads other users' push tokens and writes into their notification collections.
- **Fix:** move to a Cloud Function trigger (on message created); rules then deny cross-user writes.

## F-007: Firestore and Storage rules are not in the repo
- **Severity:** High until reviewed. **Status:** Open.
- **Evidence:** rules exist only in the Firebase console. The starter rules used to unblock login were permissive.
- **Fix:** add `firestore.rules`, `storage.rules`, `firebase.json`; owner or participant access only; protected fields not client-writable; deploy manually and note it in `CHANGELOG.md`.

## F-008: Unguarded `console.log`
- **Severity:** Low. **Status:** Open.
- **Evidence:** 34 of 80 console calls are unguarded and log uids, token fragments and sign-in errors.
- **Fix:** a dev-only logger; remove the rest.

## F-009: Dependency vulnerabilities
- **Severity:** Medium. **Status:** Open.
- **Evidence:** `npm audit --omit=dev`: 7 high (`firebase`/`@firebase/firestore`/`@grpc/grpc-js`, fixed in firebase 13.5.1; `expo-router`/`query-string`/`decode-uri-component`, fixed in expo-router 58.1.1) and 6 moderate (`expo`/`@expo/fingerprint`/`minimatch`, `react-native-svg`/`css-select`/`css-what`).
- **Fix:** non-breaking `npm audit fix`, then upgrade `firebase` to 13.x as a separate step and test login, listings and chat.

## F-010: `google-services.json` is tracked
- **Severity:** Low. **Status:** Open.
- **Note:** normal for Firebase client config. Restrict the API key by app and API in Google Cloud.

## F-011: Unbounded listeners and queries
- **Status:** Fixed (verified: `tsc`, lint, bundle export).
- Home feed now paginates (24 per page, cursor); chat messages (200), conversations (50) and notifications (50) are limited.

## F-013: CI preview build failed on the runner JDK
- **Status:** Fixed (not yet verified: needs a green run of `preview.yml` on `main`).
- **Evidence:** `react-native-screens`, `worklets` and `nitro-modules` `configureCMake` failed with "restricted method in java.lang.System", same as Java 25 locally.
- **Fix:** `actions/setup-java` with Temurin 17 in `.github/workflows/preview.yml`; Node raised to 22.

## F-012: Install, lint and config errors
- **Status:** Fixed (verified: `npm install`, `tsc`, lint, `expo export`).
- Server-only dependencies moved to `functions/package.json`; 26 React Compiler lint errors fixed; invalid `splashIcon` removed from `app.json`; light-mode status bar fixed; dark mode detection no longer compares a color string.

## Dead code and quality (not yet removed)
- Junk files: `build_android.log`, `expo-log.txt`, `hello_world.txt`, `TODO.md`, `TODO_SELFIE_FIX.md`.
- Unused: `components/MessageSellerButton.tsx`, `services/aiChatService.ts`, `uploadGovernmentIdImageToFirestore` and `uploadImageIfLocal` (`services/storage.ts`), `triggerNotification`, `getSellerReviews`, `syncSellerReviewAggregate`, several unused exports.
- Unused dependencies: `expo-haptics`, `expo-linear-gradient`, `expo-crypto`, `expo-web-browser`, `expo-auth-session`, probably `react-native-reanimated` and `react-native-worklets`.
- Quality: about 50 `any`, no error boundary, errors only logged, large files (`Chat` 895 lines, `sell` 887, `IDUploadScreen` 739, `profile` 539).

## Scope and coverage
- **Examined:** app source, `functions/src`, dependencies (`npm audit`), config (`app.json`, `tsconfig`, eslint), type check, lint, Android bundle export, emulator run of the welcome screen, home feed, Profile and Settings.
- **Not examined:** Firestore and Storage rules (console only), deployed functions and their environment, EAS credentials, release-build size and speed, Sell, Messages, Chat and listing detail on a device, iOS.
- There is no test runner, so nothing here was covered by automated tests.
