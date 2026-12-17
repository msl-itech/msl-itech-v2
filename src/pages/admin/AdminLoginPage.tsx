import { FormEvent, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { AdminAccessError, fetchAdminStats, getAdminPassword, setAdminPassword } from "@/lib/admin-access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const MESSAGES: Record<AdminAccessError["reason"], string> = {
  "wrong-password": "Mot de passe incorrect.",
  "not-configured": "Aucun mot de passe admin n'est encore défini.",
  unavailable: "Les statistiques sont indisponibles pour le moment. Réessayez.",
};

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (getAdminPassword()) return <Navigate to="/admin" replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await fetchAdminStats(password, 1);
      setAdminPassword(password);
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(MESSAGES[err instanceof AdminAccessError ? err.reason : "unavailable"]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">MSL-iTECH</p>
        <h1 className="mt-2 text-2xl font-semibold text-card-foreground">Espace admin</h1>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="admin-password">Mot de passe</Label>
            <Input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              autoFocus
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" className="h-11 w-full" disabled={busy}>
            Entrer
          </Button>
        </form>
      </div>
    </main>
  );
}
