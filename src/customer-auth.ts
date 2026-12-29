import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { requireSupabase } from "./supabase";

WebBrowser.maybeCompleteAuthSession();

export function customerAuthRedirectUrl(source?: string) {
  if (Platform.OS === "web") {
    const url = new URL("/customer/auth-callback", window.location.origin);
    if (source) url.searchParams.set("source", source);
    return url.toString();
  }
  return Linking.createURL(
    "/customer/auth-callback",
    source ? { queryParams: { source } } : undefined,
  );
}

export async function completeCustomerAuthCallback(callback: string) {
  const callbackUrl = new URL(callback);
  const hashParams = new URLSearchParams(callbackUrl.hash.slice(1));
  const callbackError =
    callbackUrl.searchParams.get("error_description") ??
    callbackUrl.searchParams.get("error") ??
    hashParams.get("error_description") ??
    hashParams.get("error");
  if (callbackError) throw new Error(callbackError);

  const auth = requireSupabase().auth;
  const code = callbackUrl.searchParams.get("code");
  if (code) return auth.exchangeCodeForSession(code);

  const accessToken =
    hashParams.get("access_token") ??
    callbackUrl.searchParams.get("access_token");
  const refreshToken =
    hashParams.get("refresh_token") ??
    callbackUrl.searchParams.get("refresh_token");
  if (!accessToken || !refreshToken) {
    throw new Error("The callback did not include a sign-in code or session.");
  }
  return auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });
}

export async function beginGoogleSignIn() {
  const isWeb = Platform.OS === "web";
  const redirectTo = customerAuthRedirectUrl(isWeb ? undefined : "google");
  const { data, error } = await requireSupabase().auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });
  if (error) throw error;
  if (!data.url) throw new Error("Google sign-in did not return an authorization URL.");

  if (isWeb) {
    window.location.assign(data.url);
    return null;
  }

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success") return null;
  if (!result.url) throw new Error("Google sign-in returned without a callback URL.");

  const { data: sessionData, error: exchangeError } =
    await completeCustomerAuthCallback(result.url);
  if (exchangeError) throw exchangeError;
  return { phoneVerified: Boolean(sessionData.user?.phone_confirmed_at) };
}
