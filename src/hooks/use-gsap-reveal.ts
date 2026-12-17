import { useEffect, type RefObject } from "react";
import { whenIdle } from "@/lib/defer";

type RevealModule = typeof import("@/lib/gsap-reveal");

let loaded: RevealModule | null = null;

/**
 * Applique les animations `data-anim` (voir src/lib/gsap-reveal.ts) à l'arbre
 * de `scopeRef`.
 *
 * gsap est chargé après le premier affichage. Tant qu'il n'est pas là, tout le
 * contenu est visible tel quel. Quand il arrive en retard, ce qui est déjà à
 * l'écran n'est pas ré-animé (pas de texte qui disparaît puis réapparaît) ;
 * seul ce qui se trouve plus bas dans la page est animé au défilement.
 * Une fois gsap chargé, les pages suivantes s'animent dès leur affichage.
 *
 * Respecte prefers-reduced-motion : sortie immédiate sans animer.
 */
export function useGsapReveal<T extends HTMLElement>(
  scopeRef: RefObject<T>,
  deps: ReadonlyArray<unknown> = [],
) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scope = scopeRef.current;
    if (!scope) return;
    if (reduce) return; // tout reste visible immédiatement

    if (loaded) return loaded.applyReveal(scope, false);

    let cancelled = false;
    let cleanup: (() => void) | undefined;
    const cancelIdle = whenIdle(() => {
      import("@/lib/gsap-reveal")
        .then((mod) => {
          loaded = mod;
          if (!cancelled) cleanup = mod.applyReveal(scope, true);
        })
        .catch(() => {
          // chargement impossible : le contenu reste affiché sans animation
        });
    });

    return () => {
      cancelled = true;
      cancelIdle();
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export default useGsapReveal;
