# Git workflow

**Applies when:** starting, committing, pushing or asking about development work.

Repo: git, default branch `main`, remote `origin` (GitHub, `Enrico-Garcia-D/the_mplace`). Every push to `main` triggers `.github/workflows/preview.yml`, which builds an Android preview APK with EAS (needs the `EXPO_TOKEN` and `GOOGLE_SERVICES_JSON_BASE64` secrets). Nothing is published to a store automatically, but a broken `main` means a broken build, so **keep `main` green**.

## Branches
- Run `git branch --show-current` before touching code.
- Work on a branch, not `main`: `feature/<area>`, `fix/<area>-<desc>`, `chore/<desc>` (tooling, docs, deps). Areas: home, sell, chat, messages, profile, auth, verification, notifications, listing, theme, functions, rules, deps, build.
- Use a dash, not a slash, inside the description (`feature/chat-attachments`, never `feature/chat/attachments`).
- Merge to `main` through a pull request once it works end to end. Never merge, force-push or delete branches unless asked.

## Commit in parts, push the group once (only when the user asks)
Never lump everything into one commit. Split pending work into **parts**: one part = one logical change that stands on its own (for example "theme tokens", "home feed", "functions hardening", "docs"). Order them: foundations first (rules, functions, shared code), then the screens that use them, then polish and docs. Every part must pass the checklist by itself. When asked to commit and push, make each part's commit in turn, then run **one** `git push` for the group. Stop at the first failing part, push nothing, and report. Stage specific paths per part (`git add <paths>`), never `git add .`, never `.env`. If one file mixes two parts, split it with `git add -p` or tell the user.

Per part: 1. Confirm the branch. 2. Run the checklist. 3. `git status` / `git diff --stat`, stage paths. 4. Commit with the format below. Then once for the group: `git push -u origin <branch>` and report branch, hashes and checklist results.

If the push is rejected, stop and tell the user. Don't force it. If CI fails, fix it with a new commit.

## Pre-push checklist
| # | Item | Update when... | Verify |
|---|------|----------------|--------|
| 1 | README.md | setup, commands, env vars or layout changed | commands in it still work |
| 2 | .gitignore | new generated, local or secret files | `git status` shows no junk, keys, `.env`, keystores or logs |
| 3 | CHANGELOG.md | any user-visible or dependency change | entry under `Unreleased` (moved under the new version on push) |
| 4 | Tests | logic changed | no test runner yet; when one exists, `npm test` passes and bug fixes get a regression test |
| 5 | Types, lint, bundle | any code change | `npx tsc --noEmit`, `npm run lint`, and `npx expo export --platform android --output-dir <folder outside the repo>` all pass |
| 6 | Expo health | dependency or `app.json` change | `npx expo-doctor` and `npx expo install --check` are clean (known: `react-native-screens` is pinned to 4.31.0 for expo-router) |
| 7 | .env.example | new `EXPO_PUBLIC_*` or function env var | lists it with a safe placeholder, no real values |
| 8 | Firebase | rules or `functions/` changed | `firestore.rules`, `storage.rules` and `functions/` build; say plainly that deploying is a manual step |
| 9 | Native rebuild | new native package, config plugin, permission or SDK change | tell the user `npm run android` (or an EAS build) is needed; JS-only changes are not |
| 10 | CI | new secret, script, Node requirement | `.github/workflows/preview.yml` still matches (it runs Node 22 and JDK 17) |
| 11 | Clean code and folder | always | follows `docs/code-quality.md` |
| 12 | docs/ | workflow or conventions changed | `docs/*.md` and `CLAUDE.md` updated |
| 13 | Version | pushing | bumped and tagged per "Versioning" below |

"Nothing needed" is valid, but check deliberately.

## Commit message
Conventional Commits:
```
<type>(<area>): <short imperative summary, max ~60 chars>

- What changed (one bullet per meaningful change)
- Why, if not obvious
- Watch out for: rules or functions to deploy, new env vars, native rebuild needed

Tested: <what was run, e.g. "tsc, lint, bundle; ran on emulator light and dark">
```
- Types: `feat`, `fix`, `perf`, `refactor`, `style`, `docs`, `chore`, `test`. Add `!` for breaking changes.
- **No `Co-Authored-By`, "Generated with Claude Code" or any other attribution** in commits or PR descriptions. This overrides defaults.
- Imperative, no trailing period, specific (not "update" or "wip"). One logical change per commit.

## Versioning (semver, per push)
The app version lives in `package.json` and `app.json` (`expo.version`). EAS manages the Android `versionCode` remotely (`appVersionSource: remote`), so do not edit it. No bump script exists yet; change both files by hand, or run `npm version <level> --no-git-tag-version` and copy the number into `app.json`.

| Bump | When | Examples |
|------|------|----------|
| patch `1.0.0 -> 1.0.1` | fixes, polish, copy, docs, tooling | restyle a card, fix a date, update a doc |
| minor `1.0.0 -> 1.1.0` | a new user-visible feature | new screen, new filter |
| major `1.x -> 2.0.0` | breaking change: data model change that old versions cannot read, removed feature | only with the user's say-so |

- A commit that is not being pushed only adds its line under `Unreleased` in `CHANGELOG.md`.
- **On each push:** bump the version, rename `Unreleased` to the new version with the date, add a fresh empty `Unreleased`, then create the tag (`v1.1.0`). Docs-only pushes need no bump.
- Never tag, release or merge unless asked.

## Firebase deploys
Rules and functions are **not** deployed by git or CI. After merging changes under `firestore.rules`, `storage.rules` or `functions/`, the owner runs the Firebase CLI deploy by hand, and the report must say so. Never print or commit secrets; `GEMINI_API_KEY` belongs in the functions environment, not the app.
