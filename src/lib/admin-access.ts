// Accès à l'espace admin : un mot de passe unique, vérifié par la fonction `admin-stats`.
// Il n'est gardé que pour l'onglet en cours (sessionStorage) et part avec chaque demande.
const STATS_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-stats`;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const STORAGE_KEY = "msl-admin-pass";

export class AdminAccessError extends Error {
  constructor(public reason: "wrong-password" | "not-configured" | "unavailable") {
    super(reason);
  }
}

export function reasonForStatus(status: number): AdminAccessError["reason"] {
  if (status === 401) return "wrong-password";
  if (status === 503) return "not-configured";
  return "unavailable";
}

export function getAdminPassword(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAdminPassword(password: string): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, password);
  } catch {
    /* stockage indisponible : il faudra ressaisir le mot de passe */
  }
}

export function clearAdminPassword(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* rien à effacer */
  }
}

export async function fetchAdminStats<T>(password: string, days: number): Promise<T> {
  let res: Response;
  try {
    res = await fetch(STATS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: KEY, Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({ password, days }),
    });
  } catch {
    throw new AdminAccessError("unavailable");
  }
  if (!res.ok) throw new AdminAccessError(reasonForStatus(res.status));
  return (await res.json()) as T;
}
