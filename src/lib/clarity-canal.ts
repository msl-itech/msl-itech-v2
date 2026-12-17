// Classe l'origine de la visite et la pose comme tag personnalisé dans Clarity,
// pour pouvoir en faire des segments.
//
// Pourquoi lire le référent plutôt que les UTM : le trafic venu des IA n'est pas
// étiquetable. ChatGPT ajoute parfois ?utm_source=chatgpt.com, Perplexity et
// Copilot rarement. Le référent, lui, est toujours là à la première page.
//
// Trois tags sont posés :
//   mf_canal   : ia | social | recherche | direct | autre
//   mf_origine : chatgpt | perplexity | linkedin | google | ...
//   mf_entree  : la page d'arrivée
//
// À appeler une fois au montage de l'application, après le script Clarity.

type Canal = 'ia' | 'social' | 'recherche' | 'direct' | 'autre';

// L'ordre compte : la première correspondance gagne. Les hôtes sont comparés en
// suffixe, donc 'chatgpt.com' attrape aussi 'www.chatgpt.com'.
const SOURCES: ReadonlyArray<{ canal: Canal; origine: string; hotes: string[] }> = [
  // Intelligences artificielles
  { canal: 'ia', origine: 'chatgpt', hotes: ['chatgpt.com', 'chat.openai.com', 'openai.com'] },
  { canal: 'ia', origine: 'copilot', hotes: ['copilot.microsoft.com', 'copilot.cloud.microsoft'] },
  { canal: 'ia', origine: 'perplexity', hotes: ['perplexity.ai'] },
  { canal: 'ia', origine: 'claude', hotes: ['claude.ai'] },
  { canal: 'ia', origine: 'gemini', hotes: ['gemini.google.com', 'bard.google.com'] },
  { canal: 'ia', origine: 'grok', hotes: ['grok.com', 'x.ai'] },
  { canal: 'ia', origine: 'mistral', hotes: ['chat.mistral.ai', 'mistral.ai'] },
  { canal: 'ia', origine: 'deepseek', hotes: ['deepseek.com'] },
  { canal: 'ia', origine: 'you', hotes: ['you.com'] },

  // Réseaux sociaux
  { canal: 'social', origine: 'linkedin', hotes: ['linkedin.com', 'lnkd.in'] },
  { canal: 'social', origine: 'facebook', hotes: ['facebook.com', 'fb.com', 'm.facebook.com'] },
  { canal: 'social', origine: 'x', hotes: ['x.com', 'twitter.com', 't.co'] },
  { canal: 'social', origine: 'instagram', hotes: ['instagram.com'] },
  { canal: 'social', origine: 'youtube', hotes: ['youtube.com', 'youtu.be'] },
  { canal: 'social', origine: 'whatsapp', hotes: ['whatsapp.com', 'wa.me'] },
  { canal: 'social', origine: 'reddit', hotes: ['reddit.com'] },
  { canal: 'social', origine: 'tiktok', hotes: ['tiktok.com'] },

  // Moteurs de recherche
  { canal: 'recherche', origine: 'google', hotes: ['google.'] },
  { canal: 'recherche', origine: 'bing', hotes: ['bing.com'] },
  { canal: 'recherche', origine: 'duckduckgo', hotes: ['duckduckgo.com'] },
  { canal: 'recherche', origine: 'ecosia', hotes: ['ecosia.org'] },
  { canal: 'recherche', origine: 'qwant', hotes: ['qwant.com'] },
  { canal: 'recherche', origine: 'yahoo', hotes: ['yahoo.'] },
];

// utm_source posé par une IA : on s'en sert, mais le référent reste prioritaire
// parce qu'il est plus difficile à falsifier et plus souvent présent.
const UTM_IA = ['chatgpt', 'openai', 'copilot', 'perplexity', 'claude', 'gemini', 'grok'];

const CLE_MEMO = 'mf_canal';

type Origine = { canal: Canal; origine: string };

function hoteDe(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function classer(referent: string, recherche: string): Origine {
  const hote = hoteDe(referent);

  // Navigation interne : ce n'est pas une entrée.
  if (hote && hote === window.location.hostname.toLowerCase()) {
    return { canal: 'direct', origine: 'interne' };
  }

  if (hote) {
    for (const s of SOURCES) {
      if (s.hotes.some((h) => hote === h || hote.endsWith('.' + h) || hote.includes(h))) {
        return { canal: s.canal, origine: s.origine };
      }
    }
  }

  // Pas de référent reconnu : on retombe sur l'UTM si elle existe.
  //
  // La comparaison est stricte, jamais par inclusion : « fiche_google » contient
  // « google » sans être du trafic de recherche, et le classer ainsi fausserait
  // la mesure de la fiche Google.
  const utm = new URLSearchParams(recherche).get('utm_source');
  if (utm) {
    const u = utm.toLowerCase().trim();
    if (UTM_IA.some((x) => u === x || u.startsWith(x + '.'))) {
      return { canal: 'ia', origine: u.replace(/\.(com|ai|org)$/, '') };
    }
    for (const s of SOURCES) {
      if (u === s.origine || s.hotes.some((h) => u === h)) {
        return { canal: s.canal, origine: s.origine };
      }
    }
    return { canal: 'autre', origine: u.slice(0, 60) };
  }

  if (!hote) return { canal: 'direct', origine: 'direct' };
  return { canal: 'autre', origine: hote.slice(0, 60) };
}

// Clarity se charge en différé. Son script crée une file d'attente dès le début,
// mais on réessaie quand même : sans ça, un tag posé trop tôt est perdu.
function poser(cle: string, valeur: string, restant = 20): void {
  const c = (window as unknown as { clarity?: (...a: unknown[]) => void }).clarity;
  if (typeof c === 'function') {
    try {
      c('set', cle, valeur.slice(0, 255));
    } catch {
      /* Clarity absent ou bloqué par le navigateur : sans conséquence. */
    }
    return;
  }
  if (restant > 0) window.setTimeout(() => poser(cle, valeur, restant - 1), 500);
}

/**
 * Pose les tags d'origine dans Clarity.
 *
 * L'origine est mémorisée pour la durée de l'onglet : le référent n'existe qu'à
 * la première page, mais les pages suivantes doivent porter la même étiquette,
 * sinon un visiteur venu de ChatGPT apparaît en « direct » dès sa deuxième page.
 */
export function marquerCanalClarity(): void {
  // Tout est enveloppé : cette fonction mesure, elle ne rend aucun service au
  // visiteur. Quoi qu'il arrive à l'intérieur, le site doit continuer comme si
  // elle n'existait pas.
  try {
    let origine: Origine;
    let memo: string | null = null;

    // En navigation privée, ou quand le stockage est bloqué, le simple accès à
    // sessionStorage lève une exception. Lire doit donc être protégé autant
    // qu'écrire.
    try {
      memo = window.sessionStorage.getItem(CLE_MEMO);
    } catch {
      memo = null;
    }

    if (memo) {
      try {
        origine = JSON.parse(memo) as Origine;
      } catch {
        origine = classer(document.referrer, window.location.search);
      }
    } else {
      origine = classer(document.referrer, window.location.search);
      // On ne mémorise pas « interne » : c'est le signe d'un appel trop tardif,
      // pas d'une vraie origine.
      if (origine.origine !== 'interne') {
        try {
          window.sessionStorage.setItem(CLE_MEMO, JSON.stringify(origine));
        } catch {
          /* sans mémoire, on reclassera à chaque page : dégradé, pas cassé */
        }
      }
    }

    poser('mf_canal', origine.canal);
    poser('mf_origine', origine.origine);

    // La page d'arrivée, seulement à la première page de la visite.
    if (!memo) poser('mf_entree', window.location.pathname.slice(0, 255));
  } catch {
    /* rien : aucune mesure ne justifie de casser une page */
  }
}
