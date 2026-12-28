# Pulse Club

An Android-first gym membership management app frontend built with Expo, React Native, and TypeScript.

## Getting started

1. Install Node.js LTS.
2. Install dependencies with `npm install`.
3. Start the Expo development server with `npm start`.
4. Press `a` in the terminal to open the app in an Android emulator, or scan the QR code with Expo Go.

For a connected Android device, enable USB debugging and run `npm run android`.

## App features

- **Visual style:** Pulse Club logo across the app and launcher icons, cross-platform Material 3 surfaces, high-contrast light and dark color schemes, safe-area-aware layouts, and profile-manager navigation with account and privacy settings.
- **Overview:** live member metrics, weekly check-ins, recent members, and a quick check-in shortcut.
- **Members:** searchable member directory, membership status, and member management for adding, updating, renewing, and removing members.
- **Profile:** edit the gym admin's name, username, phone number, and email; the admin account type is read-only.
- **Check-in:** persistent manual attendance records. QR scanning is not configured.
- **Plans:** membership tiers, pricing, included features, and live member counts.

The app uses Supabase Authentication and a PostgreSQL database. Admin sign-in is required to view or change gym data. Payments and QR scanning are not included.

The selected theme is saved on device and applied consistently across the login screen and all workspace pages.

The interface uses React Native Paper's Material 3 components and bundled Google Sans fonts across native and web platforms, with adaptive navigation: a persistent workspace rail on wide screens, a mobile bottom navigation bar, and a profile-manager drawer for account settings. The theme can be switched from the account menu or sign-in screen. `@material/web` is intentionally not used because its web components cannot render in the native iOS and Android apps.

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