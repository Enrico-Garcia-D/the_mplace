# M-Place

Expo SDK 57 / React Native 0.86 / TypeScript marketplace app (Expo Router, Firebase Auth, Firestore and Storage). Cloud Functions live in `functions/` (Node 22, own `package.json`).

## Rules
- `app/` holds screens only. Shared code goes in `components/`, `hooks/`, `utils/`, `services/`, `types/`, `theme.ts`, imported with `@/`.
- `Text` and `TextInput` come from `@/components/AppText`; icons are Ionicons outline; colors come from `theme.ts` tokens.
- `android/` is generated and git-ignored. Native config goes through `app.json`.
- Never commit secrets. `.env` is git-ignored; `EXPO_PUBLIC_*` values are public.
- Add packages with `npx expo install`, after agreeing it.
- Never commit, push or tag unless asked. Commits use Conventional Commits and carry no co-author or AI attribution line.
- Check before finishing: `npx tsc --noEmit` and `npm run lint`.

## Project instructions live in `docs/`
Read [docs/README.md](docs/README.md) for the index. Before UI work read `docs/ui-improvement.md`; before writing code, `docs/code-quality.md` and `docs/ARCHITECTURE.md` (where files go); before committing or pushing, `docs/git-workflow.md`; to run the app, `docs/DEV_SETUP.md`.
