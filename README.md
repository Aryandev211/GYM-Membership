# Pulse Club

An Android-first gym membership management app frontend built with Expo, React Native, and TypeScript.

## Getting started

1. Install Node.js LTS.
2. Install dependencies with `npm install`.
3. Start the Expo development server with `npm start`.
4. Press `a` in the terminal to open the app in an Android emulator, or scan the QR code with Expo Go.

For a connected Android device, enable USB debugging and run `npm run android`.

## App features

- **Visual style:** Pulse Club logo across the app and launcher icons, cross-platform Material 3 surfaces, high-contrast dark color scheme, safe-area-aware layouts, and profile-manager navigation with account and privacy settings.
- **Overview:** live member metrics, weekly check-ins, recent members, and a quick check-in shortcut.
- **Members:** searchable member directory, membership status, and member management for adding, updating, renewing, and removing members.
- **Profile:** edit the gym admin's name, username, phone number, and email; the admin account type is read-only.
- **Check-in:** persistent manual attendance records and a staff camera scanner for rotating member QR passes. Codes expire after 30 seconds and are redeemable once.
- **Plans:** membership tiers, pricing, included features, and live member counts.
- **Customer memberships:** public INR plan catalog with 1-, 3-, 6-, and 12-month terms, self-sign-up, email and phone verification, profile management, a live QR check-in pass, and optional Razorpay auto-pay.
- **Member community:** verified active members can share workout photos/videos, like posts, and comment.
- **Feedback and motion:** native haptics for check-ins, confirmed payments, and likes, with shorter 280–300 ms reveal animations.

The app uses Supabase Authentication and a PostgreSQL database. Admin sign-in is required to view or change gym administration data. Customer payments use Razorpay after the provider setup below. QR codes contain random, short-lived tokens that are verified and consumed on the server; a screenshot shared before expiry can still be used by someone else, so staff should scan the member's live app pass.

The staff scanner requires camera permission; on web, use HTTPS or localhost and allow camera access in the browser.

The app uses a fixed dark theme applied consistently across the login screen and all workspace pages.

The interface uses React Native Paper's Material 3 components and bundled Google Sans fonts across native and web platforms, with adaptive navigation: a persistent workspace rail on wide screens, a mobile bottom navigation bar, and a profile-manager drawer for account settings. `@material/web` is intentionally not used because its web components cannot render in the native iOS and Android apps.

## Supabase setup

1. Create a Supabase project.
2. In the Supabase SQL Editor, run every SQL migration in [`supabase/migrations/`](./supabase/migrations/) in filename order.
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

The app does not ship with sample member records. New member plans must be priced in INR by a gym admin before customer checkout is enabled. Set each customer term price from the Plans screen; blank prices remain unavailable for purchase. The seeded Starter, Performance, and All access plans can also be edited in Supabase.

## Deploying QR check-in

Do the database step before deploying the Edge Functions:

- **Existing project managed with Supabase CLI:** from the repository root, log in and link the correct Supabase project if you have not already, then apply pending migrations:

  ```bash
  npx supabase login
  npx supabase link --project-ref YOUR_PROJECT_REF
  npx supabase db push
  ```

- **Existing project migrated in the SQL Editor:** run only [`20261230130000_secure_qr_checkin.sql`](./supabase/migrations/20261230130000_secure_qr_checkin.sql) once in the SQL Editor. Do not rerun earlier migrations against an already-initialized database.
- **New project:** follow the Supabase setup above and run every migration in filename order.

Choose the database method that matches how migrations have been applied to your project; do not run both methods for the same migration. The project reference is in the Supabase project URL. Keep the database password in the CLI prompt; do not save it in app code or commit it.

Deploy both QR functions from the repository root:

```bash
npx supabase functions deploy issue-member-checkin-code
npx supabase functions deploy redeem-member-checkin-code
```

These functions use Supabase's server-provided environment variables; no additional QR secrets are needed, and the service-role key must never be added to the app.

Install the updated app dependencies and run it in Expo Go:

```bash
npm install
npx expo install --check
npx expo start --tunnel --go
```

The QR scanner and haptics work in the supported Expo Go app. If you distribute a standalone Android/iOS build, rebuild and reinstall it so the camera permission from `app.json` is included. Web camera scanning requires HTTPS (Vercel provides this) or `localhost`; grant camera permission in the browser. Haptic feedback is native-only.

To publish the web app, run `npm run build:web`, then push the changes to the branch connected to Vercel (or deploy using your existing Vercel workflow). After deployment:

1. Sign in to the customer app with a verified account that has an active membership; open the member portal and confirm the live QR pass appears and refreshes.
2. Sign in as gym staff on another device or browser, open **Check-in → Open scanner**, and scan the member's live pass.
3. Confirm the check-in appears in the staff screen. A used or expired code should be rejected; the member can present the refreshed pass.
4. On a physical phone, confirm haptics after a check-in, confirmed payment, and like. Web has no haptic feedback.

## Customer account, checkout, and community setup

1. In Supabase **Authentication → Providers → Email**, enable email sign-in and email confirmations. Supabase's default email sender is restricted and rate-limited; configure a custom SMTP provider under **Authentication → Emails** to deliver confirmation messages reliably.
2. In Google Cloud Console, create an OAuth client ID for a **Web application**. Copy its client ID and secret into Supabase **Authentication → Providers → Google**. Copy the callback URL shown on that Supabase provider screen into the Google client's **Authorized redirect URIs** exactly as shown. Keep nonce checks enabled.
3. In Supabase **Authentication → URL Configuration → Redirect URLs**, add `pulseclub://customer/auth-callback` for installed app builds. For Expo Go testing, allow the callback generated by `Linking.createURL`; its host can change when the tunnel restarts. For web testing, allow the current app origin followed by `/customer/auth-callback`. Expo web tunnel hostnames also change on restart, so add the new exact callback URL after starting a new tunnel. Avoid broad `*.on.expo.app` redirect patterns on production projects; they allow redirects to other Expo-hosted apps. If using a wildcard for isolated development, remove it before production. Set the Supabase Site URL to a stable production URL once one exists, not a temporary Expo tunnel. Web PKCE sign-in callbacks must be completed in the same browser profile where sign-in was started.
4. In Supabase **Authentication → Providers → Phone**, enable the provider, keep phone confirmations enabled, and select Twilio. Enter the Twilio **Account SID**, **Auth Token**, and **Messaging Service SID** from the Twilio Console. Leave the optional Content SID blank for SMS (it is for WhatsApp). Configure and fund the Twilio Messaging Service and ensure it is permitted to send to your customers' countries.
5. Configure the Razorpay account for INR payments and subscriptions. Set these **server-side Supabase Edge Function secrets**; never put the Razorpay secret in the Expo app:

   ```bash
   supabase secrets set RAZORPAY_KEY_ID=your_key_id RAZORPAY_KEY_SECRET=your_key_secret RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
   ```

6. Deploy the checkout, QR check-in, and webhook functions:

   ```bash
   supabase functions deploy create-membership-checkout
   supabase functions deploy cancel-membership-autopay
   supabase functions deploy issue-member-checkin-code
   supabase functions deploy redeem-member-checkin-code
   supabase functions deploy razorpay-webhook --no-verify-jwt
   ```

7. In Razorpay, configure the webhook URL as `https://<project-ref>.supabase.co/functions/v1/razorpay-webhook`, use the same webhook secret, and subscribe to `payment_link.paid`, `payment_link.expired`, `subscription.activated`, `subscription.charged`, `subscription.cancelled`, and `subscription.halted`.

Customers must verify both email and phone before checkout. Auto-pay is an explicit opt-in and can be scheduled to stop from the member portal. The community and its private media bucket are restricted to active, verified members. Checkout uses Razorpay-hosted pages so the payment UI works without adding native payment modules to Expo Go.

Razorpay subscriptions are created with a finite 999-cycle limit. This supports long-running auto-pay, but it is not literally unlimited; members can start a new membership when the subscription reaches its cycle limit.

## Stable web deployment (Vercel)

Import this repository into Vercel and deploy with the included `vercel.json`. Add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (or `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) to the Vercel project's environment variables before deploying. Use the resulting stable Vercel domain in Supabase **Authentication → URL Configuration** as the Site URL, and add `https://<your-vercel-domain>/customer/auth-callback` to Redirect URLs. In Google Cloud, add the stable app origin under **Authorized JavaScript origins**; keep the Supabase `/auth/v1/callback` URL as the OAuth client's **Authorized redirect URI**. Keep the Expo tunnel callback only for development.
