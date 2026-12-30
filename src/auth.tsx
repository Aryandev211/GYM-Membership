import { Session } from "@supabase/supabase-js";
import { PropsWithChildren, createContext, useContext, useEffect, useState } from "react";
import { AppState } from "react-native";
import { requireSupabase, supabase } from "./supabase";
import { clearLocalCaches } from "./local-cache";
import { cancelMembershipExpiryReminders } from "./expiry-reminders";

type AuthContextValue = {
  session: Session | null;
  isAdmin: boolean;
  memberId: string | null;
  isMember: boolean;
  loading: boolean;
  error: string | null;
  signOut: (localOnly?: boolean) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [initialized, setInitialized] = useState(!supabase);
  const [checkingAdmin, setCheckingAdmin] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    let active = true;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession);
    });
    const appStateSubscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void client.auth.startAutoRefresh();
      else client.auth.stopAutoRefresh();
    });
    if (AppState.currentState === "active") void client.auth.startAutoRefresh();

    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(sessionError.message);
      setSession(data.session);
      setInitialized(true);
    }).catch((sessionError: unknown) => {
      if (!active) return;
      setError(sessionError instanceof Error ? sessionError.message : "Could not restore your sign-in session.");
      setInitialized(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
      appStateSubscription.remove();
      client.auth.stopAutoRefresh();
    };
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    const client = supabase;
    if (!initialized || !client) return;
    if (!userId) {
      setIsAdmin(false);
      setMemberId(null);
      setCheckingAdmin(false);
      return;
    }

    let active = true;
    setCheckingAdmin(true);
    setError(null);
    void (async () => {
      try {
        const { data: adminResult, error: adminError } = await client.rpc("is_gym_admin");
        if (adminError) throw adminError;
        if (!active) return;

        const isCurrentUserAdmin = adminResult === true;
        setIsAdmin(isCurrentUserAdmin);
        if (isCurrentUserAdmin) {
          setMemberId(null);
          return;
        }

        const currentUser = session?.user;
        if (!currentUser?.email_confirmed_at || !currentUser.phone_confirmed_at) {
          setMemberId(null);
          return;
        }

        const { data: memberResult, error: memberError } = await client.rpc("claim_member_account");
        if (memberError) throw memberError;
        if (active) setMemberId(typeof memberResult === "string" ? memberResult : null);
      } catch (accessError) {
        if (!active) return;
        setError(accessError instanceof Error ? accessError.message : "Could not verify account access.");
        setIsAdmin(false);
        setMemberId(null);
      } finally {
        if (active) setCheckingAdmin(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [
    initialized,
    session?.user.email_confirmed_at,
    session?.user.phone_confirmed_at,
    userId,
  ]);

  const loading = !initialized || checkingAdmin;
  const signOut = async (localOnly = false) => {
    if (session?.user.id) await cancelMembershipExpiryReminders(session.user.id);
    const client = requireSupabase();
    const { error: signOutError } = localOnly
      ? await client.auth.signOut({ scope: "local" })
      : await client.auth.signOut();
    if (signOutError) throw signOutError;
    await clearLocalCaches();
  };

  return (
    <AuthContext.Provider
      value={{ session, isAdmin, memberId, isMember: Boolean(memberId), loading, error, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
