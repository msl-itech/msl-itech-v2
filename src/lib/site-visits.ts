/**
 * Compteur de visites de la page admin.
 * Aucun cookie ni stockage : l'identifiant de visite vit en mémoire le temps de l'onglet.
 * Seul le site en ligne est compté ; les navigateurs marqués « trafic interne » sont ignorés.
 */
import { whenIdle } from "@/lib/defer";

const COUNTED_HOSTS = ["msl-itech.com", "www.msl-itech.com"];
const TRACK_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/track-visit`;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

let sessionId: string | null = null;
let lastPath: string | null = null;

/** Règle de comptage : site en ligne uniquement, jamais l'espace admin ni le trafic interne. */
export function shouldCountVisit(hostname: string, pathname: string, internal: boolean): boolean {
  if (internal) return false;
  if (!COUNTED_HOSTS.includes(hostname)) return false;
  return pathname !== "/admin" && !pathname.startsWith("/admin/");
}

export function deviceFor(width: number): "mobile" | "tablette" | "ordinateur" {
  if (width < 768) return "mobile";
  if (width < 1024) return "tablette";
  return "ordinateur";
}

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|prerender/i;

/** Navigateur piloté par un programme (robot, test automatique, pré-rendu). */
export function isAutomated(userAgent: string, webdriver: boolean): boolean {
  return webdriver || BOT.test(userAgent);
}

function isInternal(): boolean {
  try {
    return localStorage.getItem("msl_internal") === "1";
  } catch {
    return false;
  }
}

function externalReferrerHost(): string | null {
  try {
    if (!document.referrer) return null;
    const host = new URL(document.referrer).hostname.replace(/^www\./, "");
    return COUNTED_HOSTS.includes(host) || host === "msl-itech.com" ? null : host;
  } catch {
    return null;
  }
}

/** Enregistre une page vue quand le navigateur est au repos. Retourne une fonction d'annulation. */
export function recordVisit(pathname: string): () => void {
  if (typeof window === "undefined") return () => {};
  if (!shouldCountVisit(window.location.hostname, pathname, isInternal())) return () => {};
  if (isAutomated(navigator.userAgent, navigator.webdriver === true)) return () => {};
  if (pathname === lastPath) return () => {};
  return whenIdle(() => {
    lastPath = pathname;
    sessionId ??=
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    fetch(TRACK_URL, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}`, apikey: KEY },
      body: JSON.stringify({
        sessionId,
        path: pathname,
        referrerHost: externalReferrerHost(),
        lang: document.documentElement.lang || null,
        device: deviceFor(window.innerWidth),
      }),
    }).catch(() => {
      // le comptage ne doit jamais gêner la navigation
    });
  });
}
