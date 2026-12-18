# Project architecture

How the repository is laid out and where new code goes. Keep this file in sync when folders or routes change.

## Folder map

```
app/                 Expo Router: screens and routes only
  _layout.tsx        Root: fonts, splash, theme, auth gate, status bar
  index.tsx          Entry: redirects by auth/verification state
  (tabs)/            Tab bar: index (home feed), messages, sell, profile
  listing/           [id] detail, leave-review
  screens/           Screen implementations (Chat, HomeScreen, IDUploadScreen,
                     LoginScreen, PendingScreen, visual-search)
  chat.tsx, home.tsx, id-upload.tsx, login.tsx, pending.tsx
                     Thin route files that re-export a screen from screens/
  my-listings, notifications, reviews, saved-listings, settings, visual-search
components/          Shared UI: AppText, ListingCard, ListingSkeleton, SaveButton,
                     ScreenTransition, SignOutConfirmation, VerificationOverlay,
                     DefaultBackground, MessageSellerButton, verification/
hooks/               useAuthRedirect, useAuthUid, useReviews, useSavedItems,
                     useUnreadMessages, useUnreadNotifications
services/            Firebase and network access: firebase, auth, chatService,
                     notificationService, storage, geminiService,
                     idQualityService, visualSearchService, aiChatService
utils/               Pure helpers (format.ts: price, time ago, "new" check)
types/               Shared TypeScript types (Listing and others)
theme.ts             Color tokens, isDark, fonts, radius, useTheme / useThemeMode
assets/images/       App icon, logo, adaptive icon
functions/           Cloud Functions, own package.json (Node 22)
  src/               index.ts, matchFaces.ts, geminiAssist.ts
  models/            Face-api model weights
docs/                Project instructions and reference (see docs/README.md)
.github/workflows/   CI
.claude/skills/      Installed `mobile` skill
```

Root files: `app.json`, `eas.json`, `package.json`, `tsconfig.json`, `eslint.config.js`, `google-services.json` (client config), `.env` (git-ignored, `EXPO_PUBLIC_*`), `CHANGELOG.md`, `README.md`, `CLAUDE.md`.
`android/` is generated (CNG) and git-ignored; native config goes through `app.json`.

## Layers and dependency direction

```
app/ (screens)  ->  components/, hooks/  ->  services/  ->  Firebase
        \                                      ^
         \-> utils/, types/, theme.ts ---------/ (used by all layers, import nothing from above)
```

- Screens compose components and hooks and call services. Screens never import from other screens' internals.
- `services/` owns every Firebase and network call. Components do not talk to Firestore directly.
- `utils/`, `types/` and `theme.ts` import nothing from `app/`, `components/` or `services/`.
- `functions/` is a separate package and is never imported by the app.
- Imports use the `@/` alias (maps to the repo root), not `../../`.

## Routing and auth flow

1. `app/index.tsx` waits for auth, then redirects: signed out to login, unverified to `id-upload`, pending to `pending`, verified to `(tabs)`.
2. `app/_layout.tsx` keeps the splash up until auth, theme and fonts are ready.
3. Verified users land in the tab bar; listing detail, chat, reviews and the rest are pushed on top.

## Data (Firestore, Storage)

- Collections used by the app: users (profile, verification `status`), listings, conversations with messages, notifications, saved items, reviews.
- Reads are bounded: the home feed pages 24 at a time, chat messages 200, conversations 50, notifications 50.
- Rules are not in the repo yet (console only); see `docs/DEBUG_FINDINGS.md` F-007 for the planned `firestore.rules` and `storage.rules`.

## Cloud Functions

- `matchFaces`: compares the ID photo with a selfie (face-api, tfjs-node, canvas).
- `geminiAssist`: Gemini proxy so the key stays server-side.
- Deployed manually from `functions/`; see the README.

## Where new code goes

| Adding | Put it in |
|---|---|
| A new screen | `app/` route (or `app/screens/` for a large one, with a one-line route file) |
| UI used by two or more screens | `components/` |
| Stateful logic shared by screens | `hooks/` |
| Firestore, Storage or HTTP calls | `services/` |
| Formatting or other pure helpers | `utils/` |
| A shared type | `types/index.ts` |
| A color, radius or font | `theme.ts` |
| Server logic | `functions/src/` |
| A new instruction doc | `docs/`, listed in `docs/README.md` |

## Known structure debt

- `app/screens/` mixes with `app/` routes through thin wrapper files; `app/screens/_layout.tsx` also exposes them under `/screens/...`. Consolidate later.
- Large files to split: `Chat.tsx`, `sell.tsx`, `IDUploadScreen.tsx`, `profile.tsx`.
- Unused: `MessageSellerButton.tsx`, `aiChatService.ts` (see `docs/DEBUG_FINDINGS.md`). Root junk files (`build_android.log`, `expo-log.txt`, `hello_world.txt`, `TODO*.md`) are slated for deletion.
