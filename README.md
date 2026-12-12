# EMP Space

Standalone Android-first social communication app for the EMP ecosystem.

## Independence
- Separate repository: `youssefali-sudo/EMPSPACE`
- Separate Android application ID: `com.empnetwork.empspace`
- No Vercel dependency.
- Backend credentials and services will be configured independently for EMP Space.

## Stack
- Expo + React Native + TypeScript
- Android APK via EAS Build (preview profile)
- Android App Bundle via EAS Build (production profile)

## Run locally
```bash
npm install
npx expo start
```

## Build an installable APK
```bash
npx eas-cli build --platform android --profile preview
```

Before a production release, configure a real EAS project ID, backend, authentication, privacy policy, signing credentials, and Google Play data-safety declarations.

## Current milestone
UI foundation: Chats, Feed, Channels, EMP AI, and side drawer. These screens currently contain presentation/demo content; backend-backed messaging, publishing, wallet, encryption, and AI are not yet implemented.


## Supabase connection (mobile)

The app now includes an email sign-in/sign-up gate backed by the dedicated EMP Space Supabase project.

1. Copy `.env.example` to `.env` on the build machine.
2. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` using the Project URL and publishable/anon key from Supabase Project Settings → API.
3. Install dependencies with `npm install`, then run `npx expo start`.
4. The first signup creates a profile through the database trigger in `supabase/migrations/0001_initial_schema.sql`.

Never put the database password or `service_role` key in the app or repository. The repository ignores local `.env` files. The current Chats, Feed, Channels, and EMP AI content after login is still demonstration UI; realtime messaging, publishing, storage, reactions, and AI integration are separate implementation steps.
