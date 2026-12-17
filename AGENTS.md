# AGENTS.md

- Web fonts are self-hosted woff2 files in `public/fonts/` (latin subset), declared in `src/index.css` with metric-adjusted fallback faces; never load fonts from a third-party CDN. Why: late font swaps caused the homepage layout shift (CLS).
- Only the fonts used above the fold are preloaded in `index.html`. Why: extra preloads compete with the main bundle.
- A `Suspense` fallback in a page or in `Layout` always reserves height (never `null`). Why: an empty fallback lets the Footer jump under the hero, then away.
- Code not needed for the first paint (gsap reveal in `src/lib/gsap-reveal.ts`, lenis, `ChatBot`) is loaded through `whenIdle` (`src/lib/defer.ts`), never imported statically from `Layout` or a page. Why: it weighed down the main bundle and delayed the first display.
- Content marked `data-anim` is visible by default; the pre-animation hiding in `src/index.css` only applies under `html.anim-ready`, and elements already on screen when gsap arrives are left untouched (`data-anim-done`). Why: no text may depend on a script to appear, nor flash.
- The home hero image is preloaded from `index.html` only (home paths, screens ≥ 768 px); pages never inject preloads from JS. Why: a preload created by the bundle arrives too late and loaded unused images.
