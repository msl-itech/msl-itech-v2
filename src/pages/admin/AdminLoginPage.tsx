import { FormEvent, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useAdminSession } from "@/hooks/useAdminSession";
import { GoogleButton } from "@/components/admin/GoogleButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Mode = "signin" | "signup" | "forgot";

const TITLES: Record<Mode, string> = {
  signin: "Connexion à l'espace admin",
  signup: "Créer mon compte admin",
  forgot: "Mot de passe oublié",
};

export default function AdminLoginPage() {
  const { status } = useAdminSession();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (status === "admin" || status === "denied") return <Navigate to="/admin" replace />;

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "signin") {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) setError("Courriel ou mot de passe incorrect, ou courriel pas encore confirmé.");
      } else if (mode === "signup") {
        const { error: err } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/admin/connexion` },
        });
        if (err) setError(err.message);
        else setNotice("Compte créé. Ouvrez le lien reçu par courriel pour confirmer votre adresse, puis connectez-vous.");
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/admin/reinitialisation`,
        });
        if (err) setError(err.message);
        else setNotice("Si un compte existe pour cette adresse, un lien de réinitialisation vient d'être envoyé.");
      }
    } finally {
      setBusy(false);
    }
  };

  const onGoogle = async () => {
    setError(null);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}/admin/connexion`,
      extraParams: { prompt: "select_account" },
    });
    if (result.error) setError("La connexion avec Google n'a pas abouti. Réessayez.");
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">MSL-iTECH</p>
        <h1 className="mt-2 text-2xl font-semibold text-card-foreground">{TITLES[mode]}</h1>

        {mode !== "forgot" && (
          <>
            <div className="mt-6">
              <GoogleButton onClick={onGoogle} disabled={busy} />
            </div>
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              ou
              <span className="h-px flex-1 bg-border" />
            </div>
          </>
        )}

        <form onSubmit={onSubmit} className={mode === "forgot" ? "mt-6 space-y-4" : "space-y-4"}>
          <div className="space-y-1.5">
            <Label htmlFor="admin-email">Courriel</Label>
            <Input
              id="admin-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <Label htmlFor="admin-password">Mot de passe</Label>
              <Input
                id="admin-password"
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-sm text-primary">
              {notice}
            </p>
          )}
          <Button type="submit" className="h-11 w-full" disabled={busy}>
            {mode === "signin" ? "Se connecter" : mode === "signup" ? "Créer le compte" : "Envoyer le lien"}
          </Button>
        </form>

        <div className="mt-5 flex flex-col gap-2 text-sm">
          {mode === "signin" && (
            <>
              <button type="button" className="text-left text-primary underline-offset-4 hover:underline" onClick={() => switchMode("forgot")}>
                Mot de passe oublié ?
              </button>
              <button type="button" className="text-left text-primary underline-offset-4 hover:underline" onClick={() => switchMode("signup")}>
                Première connexion : créer mon compte
              </button>
            </>
          )}
          {mode !== "signin" && (
            <button type="button" className="text-left text-primary underline-offset-4 hover:underline" onClick={() => switchMode("signin")}>
              Retour à la connexion
            </button>
          )}
        </div>
        <p className="mt-6 text-xs text-muted-foreground">
          Seules les adresses autorisées peuvent consulter les statistiques.
        </p>
      </div>
    </main>
  );
}
