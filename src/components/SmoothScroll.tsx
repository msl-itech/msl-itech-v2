import { useEffect } from "react";
import { whenIdle } from "@/lib/defer";

/**
 * Smooth scroll inertiel via Lenis. Désactivé si prefers-reduced-motion.
 * Ajoute la classe `lenis-active` sur <html> pour permettre le CSS conditionnel.
 * Lenis est chargé après le premier affichage : d'ici là, le défilement natif s'applique.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    let cancelled = false;
    let dispose: (() => void) | undefined;

    const cancelIdle = whenIdle(() => {
      import("lenis")
        .then(({ default: Lenis }) => {
          if (cancelled) return;
          const lenis = new Lenis({
            duration: 1.15,
            lerp: 0.1,
            easing: (t: number) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
            smoothWheel: true,
          });

          document.documentElement.classList.add("lenis-active", "lenis-smooth");

          let rafId = 0;
          const raf = (time: number) => {
            lenis.raf(time);
            rafId = requestAnimationFrame(raf);
          };
          rafId = requestAnimationFrame(raf);

          dispose = () => {
            cancelAnimationFrame(rafId);
            lenis.destroy();
            document.documentElement.classList.remove("lenis-active", "lenis-smooth");
          };
        })
        .catch(() => {
          // chargement impossible : le défilement natif reste en place
        });
    });

    return () => {
      cancelled = true;
      cancelIdle();
      dispose?.();
    };
  }, []);

  return null;
}

export default SmoothScroll;
