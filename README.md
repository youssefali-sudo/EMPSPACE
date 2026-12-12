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
