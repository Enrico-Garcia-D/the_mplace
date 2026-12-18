# Changelog

All notable changes to this project are documented here.

## Unreleased

## 1.1.1 - 2026-12-18

### Fixed
- CI preview build failing in the CMake step: the workflow now uses JDK 17 (and Node 22).

## 1.1.0 - 2026-12-18

### Changed
- Minimalist redesign started: neutral light and true-black dark palettes with one teal accent, flat surfaces, hairline borders, and shared radius tokens in `theme.ts`. The home feed and listing cards are done; other screens still use the old glass look.
- Inter (Regular and SemiBold) replaces the system font through `components/AppText.tsx`, which maps every `fontWeight` to the right Inter file.
- Icons switched to the thin outline variants (filled star and heart kept for rated and saved states).
- Dark mode is detected with `theme.isDark` instead of comparing a background color string.
- Status bar icons now follow the theme (they were invisible in light mode).
- Upgraded to Expo SDK 57 (React Native 0.86); fixes the Hermes memory regression.
- Home feed loads listings in pages of 24 (pull to refresh, load more on scroll) instead of listening to the whole collection live.
- Listing cards are a memoized component using `expo-image` (disk and memory cache); other screens' remote images use `expo-image` too.
- Chat messages, conversations and notifications listeners are bounded (latest 200, 50 and 50).
- The splash screen stays up until auth and the saved theme are ready, removing the spinner and light-theme flash.
- Tab bar height respects the system navigation inset.
- Icons are imported from `@expo/vector-icons/Ionicons` so the other icon fonts (about 3.6 MB) are no longer bundled.
- Moved `components/`, `hooks/` and `theme.ts` out of `app/` so they are no longer registered as routes; imports use the `@/` alias.
- Hard-coded teal colors replaced with theme tokens on several screens (fixes dark mode).

### Added
- `@expo-google-fonts/inter` dependency (two weights, about 0.8 MB).
- Skeleton loading grid, a clearer empty and error state with Retry and Clear filters, and a "NEW" badge on listings under 24 hours old on the home feed.
- `functions/package.json` (Node 22); server-only packages moved out of the app's root `package.json`.
- Project docs in `docs/` (index, architecture, git workflow, code quality, UI rules, audit findings, `DEV_SETUP.md` for Windows and Android emulator setup); setup guides moved there.

### Removed
- Unused images (`defaultBG*.png`, `react-logo*.png`, `partial-react-logo.png`, `splash-icon.png`) and the unused `@google/genai` dependency.
- Oversized `TM-Logo.png` shrunk from 1024px (1.1 MB) to 512px (147 KB).

### Fixed
- `npm install` failing on Windows (native `tfjs-node` and `canvas` builds in the app package).
- React Compiler lint errors for refs read during render and state set in effects.
- Invalid `splashIcon` field under `android.adaptiveIcon` in `app.json`.
