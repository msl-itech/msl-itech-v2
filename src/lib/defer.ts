/**
 * Lance `cb` quand la page a fini de charger et que le navigateur est au repos.
 * Sert à charger le code non indispensable au premier affichage (animations,
 * défilement fluide, chatbot) sans retarder le contenu.
 * Retourne une fonction d'annulation.
 */
export function whenIdle(cb: () => void, timeout = 2500): () => void {
  if (typeof window === "undefined") return () => {};
  let cancelled = false;
  let handle: number | undefined;
  let usedIdle = false;

  const schedule = () => {
    if (cancelled) return;
    if (typeof window.requestIdleCallback === "function") {
      usedIdle = true;
      handle = window.requestIdleCallback(() => !cancelled && cb(), { timeout });
    } else {
      handle = window.setTimeout(() => !cancelled && cb(), 300);
    }
  };

  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });

  return () => {
    cancelled = true;
    window.removeEventListener("load", schedule);
    if (handle === undefined) return;
    if (usedIdle) window.cancelIdleCallback(handle);
    else window.clearTimeout(handle);
  };
}
