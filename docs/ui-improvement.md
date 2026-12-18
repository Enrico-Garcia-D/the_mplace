# UI improvement instructions

**Applies when:** the user asks to improve, redesign, polish, restyle or fix the look or UX of anything in the app.

## Skills
Invoke before editing screens: `/mobile` (installed in `.claude/skills/mobile/`) and `/design-taste-frontend`.

## Design direction: minimalist
- **Flat surfaces.** No glass or translucent `rgba` backgrounds, no shadows or elevation, hairline borders (`StyleSheet.hairlineWidth`) only where a divider is needed.
- **One accent: teal** (`theme.primary`). Everything else is neutral: near-white or true-black backgrounds, a gray text scale.
- **Type:** Inter through `@/components/AppText`, only Regular and SemiBold (any heavier weight maps to SemiBold). Sizes 11 to 17 for UI, larger only for screen titles.
- **Icons:** Ionicons, thin `-outline` versions, 16 to 24 px, neutral color. Filled `star` and `heart` only for rated and saved.
- **Shape:** radius tokens from `theme.ts` (`sm` 8, `md` 12, `lg` 16). **Listing cards have square corners** (owner decision); fields, buttons and sheets use `radius.md`.
- **Spacing:** 16 px screen padding, 8 px steps. More whitespace instead of more borders.
- **Chips and filters:** text only, outlined; the active one is inverted (`theme.text` on `theme.background`).
- Done so far: theme tokens, Inter, icons, home feed, listing cards, tab bar. Still on the old look: Profile, Settings, Sell, Messages, Chat, listing detail, notifications, my-listings, saved items, login and the ID flow.

## Project context
- Expo SDK 57, React Native 0.86, Expo Router, React Compiler enabled, TypeScript.
- Colors only from `useThemeMode()` tokens; dark mode is `theme.isDark`. Both light and dark must work.
- The status bar follows the theme (`app/_layout.tsx`). The tab bar height adds the bottom safe-area inset.
- Currency is peso (₱), formatted with `utils/format.ts`.
- Don't change Firebase data shapes for a visual change.

## Rules
- Keep every feature working: sign-in, verification flow, listing, chat, saved items, reviews, notifications, visual search.
- No generic "AI look": purple gradients, emoji icons, identical rounded cards everywhere, filler copy, "Welcome back" greetings.
- Handle loading (skeletons), empty, error (with Retry), long text, large numbers and offline.
- Touch targets at least 44 px. Text contrast at least 4.5:1 (white on `theme.primary` is the checked pair). Labels for icon-only buttons (`accessibilityLabel`).
- Works on small phones, large phones, large font sizes, with the keyboard open.
- Focused changes; don't rewrite unrelated files. After a restyle, remove styles that nothing uses.

## Before saying it's done
1. `npx tsc --noEmit` and `npm run lint` pass.
2. `npx expo export --platform android --output-dir <folder outside the repo>` passes.
3. Run it on the emulator (`docs/DEV_SETUP.md`), open every changed screen in **light and dark**, and look at screenshots.
4. State what you did not see on a screen.
5. UI-only changes need no native rebuild; say so.
