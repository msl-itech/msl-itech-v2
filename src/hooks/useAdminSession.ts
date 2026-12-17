import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AdminStatus = "loading" | "signedOut" | "denied" | "admin";

/**
 * Session de l'espace admin. Le rôle est vérifié côté serveur (claim_admin_role) ;
 * les données restent de toute façon protégées par les règles d'accès de la base.
 */
export function useAdminSession(): { status: AdminStatus; email: string | null } {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    supabase.auth.getSession().then(({ data: d }) => setSession(d.session));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) {
      setIsAdmin(null);
      return;
    }
    let cancelled = false;
    setIsAdmin(null);
    supabase.rpc("claim_admin_role").then(({ data, error }) => {
      if (!cancelled) setIsAdmin(!error && data === true);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const email = session?.user.email ?? null;
  if (session === undefined) return { status: "loading", email };
  if (session === null) return { status: "signedOut", email };
  if (isAdmin === null) return { status: "loading", email };
  return { status: isAdmin ? "admin" : "denied", email };
}
