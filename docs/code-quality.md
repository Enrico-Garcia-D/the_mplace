# Code quality: clean, organized, no spaghetti

**Applies when:** writing, changing or reviewing any code (`app/`, `components/`, `hooks/`, `services/`, `utils/`, `functions/`).

## Principles
- **Simple over clever.** If it needs a long explanation, simplify it.
- **One job per function and component.** Functions under ~30 lines, files under ~300. Past that, split by responsibility. (Known exceptions waiting for a split: `Chat.tsx`, `sell.tsx`, `IDUploadScreen.tsx`, `profile.tsx`.)
- **No duplication.** Extract on the third repeat, not earlier.
- **Flat flow.** Early returns, max ~3 nesting levels.
- **No dead code.** Delete unused functions, imports, variables, files and commented-out code. Git keeps history.
- **No speculative features.** Build what was asked.
- **Change only what the task needs.** No drive-by reformatting. Keep each file's existing line endings.

## Comments: few and simple
- Default is no comment. Comment only the *why* (workaround, business rule, Firestore quirk), one short line.
- No banners, changelog or author comments. No `TODO` or `FIXME` without a reason.

```ts
// Bad: restates the code
// loop through listings and format price

// Good: non-obvious reason
// Custom fonts on Android ignore fontWeight, so pick the family from the weight.
```

## Structure
- `app/`: screens and routes **only**. Anything in `app/` becomes a route.
- `components/`, `hooks/`, `utils/`, `services/`, `types/`, `theme.ts`: shared code, imported with the alias (`@/components/ListingCard`). No deep `../../` chains.
- `services/`: Firebase and network access. Screens call services or hooks, not raw SDK calls scattered across JSX.
- `functions/`: Cloud Functions, its own `package.json` (Node 22). Never import it from the app.
- Names: `camelCase` variables and functions, `PascalCase` components and types. Booleans read as questions (`isNew`, `hasReceipt`).

## React Native conventions
- **Text:** import `Text` and `TextInput` from `@/components/AppText`, never from `react-native`. It maps `fontWeight` to the Inter files.
- **Icons:** `import Ionicons from "@expo/vector-icons/Ionicons"` (never the barrel import, it bundles every icon font). Use the `-outline` names. Filled `star` and `heart` only for rated and saved states.
- **Colors and sizes:** from `theme.ts` (`useThemeMode()`, `radius`). No hex literals in screens. Detect dark mode with `theme.isDark`, never by comparing a color string.
- **Images:** `expo-image` for remote photos (cached). Keep assets small; nothing over ~200 KB without a reason.
- **Lists:** `FlatList` with a stable `keyExtractor` and a memoized item component. Firestore queries get a `limit()`; page with `startAfter` instead of listening to a whole collection.
- **React Compiler rules are on** (lint enforces them): never read refs during render; create `Animated.Value` with `useState(() => new Animated.Value(0))`; never set state synchronously inside an effect.
- **Dependencies:** add with `npx expo install <pkg>` after agreeing it, never by typing versions. Remove a package when its last import goes away.
- **Logging:** no bare `console.log`. Guard with `__DEV__` and never log user IDs, tokens, emails or photos.

## Firebase and security
- Never trust the client for anything that grants access. Verification `status`, roles and counters are written by Cloud Functions; rules must refuse client writes to those fields.
- Rules live in the repo (`firestore.rules`, `storage.rules`) and are reviewed like code.
- Functions: check `request.auth`, validate and size-limit every input, never fetch a client-supplied URL without an allow-list, never return stack traces.
- No secrets in the app. Anything `EXPO_PUBLIC_*` ships in the binary and is public. API keys for third parties (Gemini) stay in the functions environment.
- Handle errors where the user is waiting: show a clear message and a retry, never only `console.error`. Fail loudly in code, calmly on screen.

## Tests
- No test runner is set up yet. When one is added (needs approval), logic that affects money-like data, verification, dates and filters gets a test, and a bug fix gets a regression test that fails without the fix. Never weaken a test to pass.

## Folder stays clean
- Delete dead code, old copies, scratch scripts, unused assets and unused dependencies.
- Never commit `node_modules/`, `dist/`, `android/`, logs, `.env`, keystores. Scratch files live outside the repo.
- No duplicate docs: update the existing one.

## Review yourself before finishing
1. Could a new developer follow this without asking? If not, simplify.
2. Leftover `console.log`, unused import, commented-out block? Remove.
3. Anything too big or doing two jobs? Split.
4. Any file that shouldn't exist anymore? Delete.
5. `npx tsc --noEmit` and `npm run lint` clean?
