# EMP Space backend client

The mobile client reads only these public Expo environment variables:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` (or the project's publishable key)

Copy `.env.example` to `.env` locally and fill in values from the dedicated EMP Space Supabase project.

Never put a database password or Supabase `service_role` secret in the app, Expo public variables, or GitHub. The anon/publishable key is designed to be used by clients; database access must be restricted by Row Level Security policies.

This client stores the user's auth session with Expo SecureStore. If credentials are absent, `supabase` is null and the app can show a setup state instead of crashing.
