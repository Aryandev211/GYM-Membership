# Pulse Club

An Android-first gym membership management app frontend built with Expo, React Native, and TypeScript.

## Getting started

1. Install Node.js LTS.
2. Install dependencies with `npm install`.
3. Start the Expo development server with `npm start`.
4. Press `a` in the terminal to open the app in an Android emulator, or scan the QR code with Expo Go.

For a connected Android device, enable USB debugging and run `npm run android`.

## App features

- **Visual style:** refined dark surfaces, high-contrast citrus accents, safe-area-aware layouts, a slide-out navigation drawer, and native Apple Liquid Glass cards on supported iOS versions.
- **Overview:** live member metrics, weekly check-ins, recent members, and a quick check-in shortcut.
- **Members:** searchable member directory, membership status, and member creation.
- **Check-in:** persistent manual attendance records. QR scanning is not configured.
- **Plans:** membership tiers, pricing, included features, and live member counts.

The app uses Supabase Authentication and a PostgreSQL database. Admin sign-in is required to view or change gym data. Payments and QR scanning are not included.

Native Liquid Glass cards require iOS 26 or later. Android and unsupported iOS versions retain the solid dark-card style.

## Supabase setup

1. Create a Supabase project.
2. In the Supabase SQL Editor, run [`supabase/migrations/20261225180000_initial_schema.sql`](./supabase/migrations/20261225180000_initial_schema.sql).
3. In Supabase **Authentication → Users**, create an admin user with an email and password. Copy the user's UUID.
4. In the SQL Editor, grant that user gym-admin access by replacing the UUID below and running:

   ```sql
   insert into public.gym_admins (user_id)
   values ('PASTE-AUTH-USER-UUID-HERE');
   ```

5. Copy `.env.example` to `.env` and fill in the project's URL and publishable (anon) key from Supabase **Project Settings → API**. Never put a `service_role` key in the app.
6. Restart Expo after setting environment variables:

   ```bash
   npx expo start --tunnel --go
   ```

The app does not ship with sample member records; add members after signing in. New memberships are initially set to expire 30 days after creation. Membership status is calculated from that expiry date. The seeded Starter, Performance, and All access plans can be edited in Supabase.

Pls use npx expo start --tunnel --go cmd in terminal for mobile viewing /Aryan B