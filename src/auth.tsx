import { Session } from "@supabase/supabase-js";
import { PropsWithChildren, createContext, useContext, useEffect, useState } from "react";
import { AppState } from "react-native";
import { requireSupabase, supabase } from "./supabase";

type AuthContextValue = {
  session: Session | null;
  isAdmin: boolean;
  loading: boolean;
  error: string | null;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [initialized, setInitialized] = useState(!supabase);
  const [checkingAdmin, setCheckingAdmin] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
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
      setCheckingAdmin(false);
      return;
    }

    let active = true;
    setCheckingAdmin(true);
    setError(null);
    void Promise.resolve(client.rpc("is_gym_admin")).then(({ data, error: adminError }) => {
      if (!active) return;
      if (adminError) {
        setError(adminError.message);
        setIsAdmin(false);
      } else {
        setError(null);
        setIsAdmin(data === true);
      }
      setCheckingAdmin(false);
    }).catch((adminError: unknown) => {
      if (!active) return;
      setError(adminError instanceof Error ? adminError.message : "Could not verify gym admin access.");
      setIsAdmin(false);
      setCheckingAdmin(false);
    });

    return () => {
      active = false;
    };
  }, [initialized, userId]);

  const loading = !initialized || checkingAdmin;
  const signOut = async () => {
    const { error: signOutError } = await requireSupabase().auth.signOut();
    if (signOutError) throw signOutError;
  };

  return (
    <AuthContext.Provider value={{ session, isAdmin, loading, error, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
