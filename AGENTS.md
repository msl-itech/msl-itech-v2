# AGENTS.md

- Web fonts are self-hosted woff2 files in `public/fonts/` (latin subset), declared in `src/index.css` with metric-adjusted fallback faces; never load fonts from a third-party CDN. Why: late font swaps caused the homepage layout shift (CLS).
- Only the fonts used above the fold are preloaded in `index.html`. Why: extra preloads compete with the main bundle.
- A `Suspense` fallback in a page or in `Layout` always reserves height (never `null`). Why: an empty fallback lets the Footer jump under the hero, then away.
