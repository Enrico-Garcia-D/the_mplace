# M-Place

M-Place is a simple local marketplace app built with Expo.

## Features

- Browse listings by category.
- Search items with text.
- Use visual search to find similar products from a photo.
- Chat with buyers and sellers.
- Receive push notifications for new activity.
- Verify users with ID before messaging and selling.

## Getting Started

- Install dependencies with `npm install`.
- Start the app with `npx expo start`.
- Full Windows and Android emulator setup: see [docs/DEV_SETUP.md](docs/DEV_SETUP.md).

## Project layout

- `app/`: screens and routes only (Expo Router).
- `components/`, `hooks/`, `utils/`, `services/`, `types/`, `theme.ts`: shared code, imported with the `@/` alias (for example `@/components/ListingCard`).
- `functions/`: Firebase Cloud Functions (separate package).
- Full folder map, layers and where new code goes: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Cloud Functions

The backend lives in `functions/` with its own `package.json` (Node 22). Install and deploy from that folder, not the repo root:

- `cd functions && npm install && npm run build`
- `npm run deploy` (needs the Firebase CLI). `@tensorflow/tfjs-node` and `canvas` build native code, so install them on Linux/WSL or let Firebase build them on deploy.

## Notes

- The app uses Expo Router for navigation.
- Firebase handles auth, chat, listings, and storage.
