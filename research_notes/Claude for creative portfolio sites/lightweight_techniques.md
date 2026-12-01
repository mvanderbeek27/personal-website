# Lightweight, memorable creative techniques for a personal portfolio (state as of 2026-12-01)

## 1. Native CSS/browser features and their support in 2026

### Takeaway
Most "wow" effects a portfolio needs are now native: scroll-driven animations became Baseline Newly available in Oct 2026 (Firefox 159 was the last engine), same-document view transitions are Baseline since Oct 2025, and anchor positioning and :has() are broadly usable. The main remaining gap is cross-document view transitions in Firefox, which needs a progressive-enhancement mindset.

### Cited Findings
- Scroll-driven animations (animation-timeline: scroll()/view()) reached Baseline Newly available in October 2026: Chrome/Edge 115, Safari 26, Firefox 159 (enabled by default). — [web.dev, New to the web platform in October (2026)](https://web.dev/blog/web-platform-10-2026)
- Older sources (caniuse snapshot through Firefox 155, early-2026 guides) still show Firefox as unsupported or behind a flag; those predate Firefox 159. — [caniuse scroll-driven animations](https://caniuse.com/wf-scroll-driven-animations); a web-features-explorer page also still listed a Safari/iOS gap that I could not verify — [web-features-explorer](https://web-platform-dx.github.io/web-features-explorer/features/scroll-driven-animations)
- Same-document View Transitions are Baseline Newly available since Oct 2025 (Firefox 144 was the last engine). — [web.dev](https://web.dev/blog/same-document-view-transitions-are-now-baseline-newly-available)
- Cross-document View Transitions (@view-transition { navigation: auto }): Chrome and Safari support; Firefox only partial per a caniuse snapshot (not supported to 142, partial 144-150). The web-features-explorer says Baseline is blocked by Firefox, and Firefox for Android is unsupported. It is an Interop 2026 focus area. — [caniuse](https://caniuse.com/cross-document-view-transitions), [web-features-explorer](https://web-platform-dx.github.io/web-features-explorer/features/cross-document-view-transitions), [Mozilla Interop 2026](https://hacks.mozilla.org/2026/02/launching-interop-2026/)
- CSS anchor positioning is Baseline Newly available since Firefox 147 (released 2026-01-13); Chrome/Edge 125, Safari 26. Caniuse still shows Firefox 147-150 as Partial, and one open Mozilla bug covers anchoring a absolute element to a fixed one. Adobe's page marks it "Baseline: Limited" (conflicting; likely stale). — [web.dev Jan 2026](https://web.dev/blog/web-platform-01-2026?hl=en), [Firefox 147 notes](https://developer.mozilla.org/en-US/Firefox/Releases/147), [caniuse](https://caniuse.com/css-anchor-positioning), [Mozilla bug 2014997](https://bugzilla.mozilla.org/show_bug.cgi?id=2014997)
- :has() is Baseline Widely available (June 2026 digest; newly available Dec 2023). Container queries are Widely available (Aug 2025). Also Widely available in June 2026: CSS mask, & nesting, pow(), @media (scripting), :dir(). field-sizing is Newly available. — [web.dev Baseline digest Jun 2026](https://web.dev/blog/baseline-digest-jun-2026.md.txt), [web.dev container queries](https://web.dev/articles/baseline-in-action-container-queries.md.txt)
- @starting-style (with transition-behavior: allow-discrete) became Baseline Newly available Aug 2024 (Firefox 129 completed it; Safari 17.4 vs 17.5 differs between locale versions of the article). Given 2+ years elapsed, it should be Widely available by now, but I did not find a source stating that. — [web.dev entry animations](https://web.dev/blog/baseline-entry-animations)
- text-wrap: balance / text-wrap-style is Baseline 2024 Newly available per MDN. — [MDN text-wrap-style](https://developer.mozilla.org/docs/Web/CSS/text-wrap-style)
- New in 2026 (Baseline Newly): CSS typed arithmetic in calc() (Chrome 140, Firefox 158, Safari 26); CSS random() has support listed in Chrome 156, Safari 26.2, Firefox 161 (not stated as Baseline). JPEG XL: Chrome 155, Firefox 158, Safari 17 (Baseline not stated). — [web.dev Oct 2026](https://web.dev/blog/web-platform-10-2026)
- WebKit guidance: CSS animations/transitions are cheaper than script-driven ones; only transform, opacity and filter avoid layout/paint costs; keep scrolling on native paths rather than JS scrolling. — [WebKit, How Web Content Can Affect Power Usage](https://webkit.org/blog/8970/how-web-content-can-affect-power-usage/)

### Inferences
- A scroll-reveal/parallax/progress-bar layer can be done in pure CSS with animation-timeline, with no GSAP/ScrollTrigger, and degrade to static content via @supports (animation-timeline: view()) for older browsers.
- Use cross-document view transitions as pure enhancement: Firefox visitors just get normal navigation.
- Per MDN-style Baseline conventions, a feature is "Widely available" 30 months after Newly available; @property, text-wrap: balance and @starting-style are probably there or close (not confirmed by a source).
- Verify @property and color-mix/OKLCH status: I found no authoritative source in this session.

### Gaps
- No authoritative source found for @property, color-mix(), OKLCH, SVG/SMIL animation support status in 2026 (training knowledge: all are cross-browser since 2022-2024; unverified here).
- Exact current Firefox cross-document view transition status (post-Firefox 150) not confirmed.
- Safari/iOS gap for scroll-driven animations noted by one explorer page not resolved.

## 2. Cost of heavy effects and mitigations

### Takeaway
Cost ranking, cheapest to heaviest: CSS transform/opacity animation and SVG, then small 2D canvas, then GSAP and smooth-scroll JS, then Lottie, then video backgrounds, with Three.js/WebGL shaders and particle systems the heaviest in GPU, battery and bytes. Mitigations are well established: pause offscreen and when hidden, cap pixel ratio, render on demand, lazy-load on interaction, and respect reduced-motion.

### Cited Findings
- WebKit: continuous animation is a major power cost, including offscreen animated images and autoplay video; use IntersectionObserver to run animations only when visible; canvas (2D, WebGL, WebGPU) uses the GPU, so skip draws when nothing changed; avoid many uncoordinated timers; JavaScript execution is the biggest CPU cost on many pages; aim for zero idle CPU. No numeric benchmarks given. — [WebKit](https://webkit.org/blog/8970/how-web-content-can-affect-power-usage/)
- WebKit already stops requestAnimationFrame, suspends CSS/SVG animations and throttles timers in background tabs, but developers should still use the Page Visibility API to pause work. — [WebKit](https://webkit.org/blog/8970/how-web-content-can-affect-power-usage/)
- Three.js: community guidance is to clamp devicePixelRatio (Math.min(dpr, 2); some use 1.5 on mobile), gate the rAF loop on visibility (one Discourse thread fixed jank by rendering only when the WebGL section is visible), and render on demand. Mostly third-party posts, no battery benchmarks. — [Three.js pixel ratio article](https://salivity.github.io/three.js/article/three-js-mobile-performance-limit-device-pixel-ratio), [Three.js forum thread](https://discourse.threejs.org/t/threejs-is-dropping-frame-when-scrolling-on-mobile/54444.md), [forum: high energy consumption](https://discourse.threejs.org/t/high-energy-consumption/22909.md)
- GSAP is free including former Club plugins (Webflow acquisition). Competitor Motion's comparison lists GSAP core at 27.29 kB, with ScrollTrigger +16.88 kB (unclear if gzipped; competitor source). — [Webflow](https://webflow.com/blog/gsap-becomes-free), [Motion feature comparison](https://motion.dev/docs/feature-comparison)
- Lenis is a few KB, zero dependencies, wraps native scroll (still moves native scroll position, so it works with scroll-linked libraries), disables smoothing on touch by default; allowNestedScroll can hurt performance. Exact current size not found. — [Lenis README](https://raw.githubusercontent.com/darkroomengineering/lenis/main/README.md), [Motion docs](https://motion.dev/docs/lenis)
- Median mobile page in July 2025: 2,362 KB; one secondary report gives median mobile JS as 697 KB (2024 Almanac: 558 KB). — [Web Almanac 2025 page weight](https://almanac.httparchive.org/en/2025/page-weight), [lavx summary](https://news.lavx.hu/article/http-archive-2025-web-almanac-reveals-a-decade-of-growth-persistent-accessibility-gaps-and-shifting-css-adoption); 2024: [Web Almanac 2024](https://almanac.httparchive.org/en/2024/page-weight)

### Inferences
- Custom-cursor and smooth-scroll libraries are cheap in bytes but add per-frame JS and fight native scrolling; native scroll-driven animations and CSS scroll-behavior are the zero-JS replacement. A custom cursor is best done with one transform-only element updated in rAF, only for (pointer: fine) and hover-capable devices.
- Rough tiering for planning (my judgment, not benchmarked): Free: CSS transforms/opacity, @starting-style, view transitions, SVG stroke animation, text-wrap. Cheap: <10 kB JS canvas/ASCII effects with visibility pause. Moderate: GSAP+ScrollTrigger (~45 kB), Lottie (library plus JSON), small looping muted video poster-first. Expensive: Three.js (library is large; not measured here), fullscreen shaders, particle systems, large autoplay video.
- Checklist for any canvas/WebGL piece: IntersectionObserver pause, visibilitychange pause, dpr cap, ~30fps cap if ok, static poster fallback, load on click/idle/visible, skip entirely under prefers-reduced-motion or saveData.

### Gaps
- No quantified battery/GPU numbers found for Three.js, Lottie, video backgrounds, or custom cursors.
- Three.js, Lottie (lottie-web, dotLottie) and Lenis current gzip sizes not verified; the Almanac 697 KB JS figure is from a secondary source.
- prefers-reduced-motion / prefers-reduced-data / Save-Data and low-power detection (e.g. navigator.getBattery, hardwareConcurrency, deviceMemory) not researched with sources.

## 3. Performance budgets and targets

### Takeaway
Core Web Vitals "good" at the 75th percentile: LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1. A creative static portfolio can realistically target well under the 512 KB (uncompressed) club limit with JS in the tens of KB, using WOFF2, subsetting and font-display.

### Cited Findings
- Thresholds (75th percentile): LCP good <= 2500 ms, poor > 4000 ms; INP good <= 200 ms, poor > 500 ms; CLS good <= 0.1, poor > 0.25. All three are stable Core Web Vitals. — [web.dev thresholds](https://web.dev/articles/defining-core-web-vitals-thresholds)
- 512KB Club: total UNCOMPRESSED resources <= 512 KB; teams Green < 100 KB, Orange < 250 KB, Blue < 512 KB. Creator Kev Quirk announced the club is being sunset (~950 sites listed); the date is unconfirmed in what I read. — [512kb.club FAQ](https://512kb.club/faq/), [Kev Quirk, sunsetting](https://kevquirk.com/sunsetting-the-512kb-club)
- 250KB Club is a separate project (repo sontek/nkoehring) limiting pages to <= 250 KB, measured with YellowLabTools; its measurement method has been questioned (a listed site appeared to be 635 KB compressed). One blogger lost membership due to Google Fonts. — [250kb-club repo](https://github.com/sontek/250kb-club), [discussion #414](https://www.github.com/nkoehring/250kb-club/discussions/414)
- Fonts: serve WOFF2 (universally supported), subset (manually, or via unicode-range / provider query strings), preload critical fonts; font-display: swap avoids invisible text but can cause layout shift unless the fallback's metrics match. — [web.dev font best practices](https://web.dev/articles/font-best-practices), [Optimize web fonts](https://web.dev/learn/performance/optimize-web-fonts)
- Real small examples: a 128 KB terminal-themed portfolio; a 69 KB portfolio using Google tools. — [dev.to 128 KB](https://dev.to/cod-e-codes/how-i-built-my-128-kb-terminal-themed-portfolio-site-and-template-52om), [dev.to 69 KB](https://dev.to/vadimengineer/how-i-built-a-69kb-portfolio-with-googles-coolest-tools-1494)

### Inferences
- Suggested budget (my proposal): total transfer <= 250 KB initial (Orange team), JS <= 50 KB gzip, 1 to 2 WOFF2 variable font files (<= 60 KB total), hero image AVIF/WebP <= 100 KB, no render-blocking third-party scripts. Heavy effect payloads only after interaction.
- Self-hosting fonts (not Google Fonts) avoids an extra origin and the 250KB Club penalty.
- Use size-adjust/ascent-override fallback metrics to counter font-display: swap CLS.

### Gaps
- Not researched with sources: AVIF vs WebP savings, Lighthouse score weighting in current versions, INP field-versus-lab nuance, 512KB Club handoff status.

## 4. Frameworks and hosting

### Takeaway
Astro is the best fit: HTML-only output by default with opt-in islands (client:visible/idle). Cloudflare Pages has the strongest free static bandwidth position; Vercel Hobby is non-commercial and Netlify's free tier moved to credits in 2026 (verify).

### Cited Findings
- Astro renders UI components to HTML/CSS and strips client JS by default; client:* directives opt a component in to hydration; client:visible loads when in viewport, client:idle when browser idle. — [Astro islands docs](https://docs.astro.build/en/concepts/islands)
- Hosting (secondary DEV/comparison sources, 2026): Cloudflare Pages free tier has no bandwidth metering for static assets (500 builds/mo; functions share Workers' 100k requests/day); Vercel Hobby 100 GB/mo and non-commercial only; Netlify reportedly moved to a credit system in April 2026 (300 credits, 20 credits/GB, so roughly 30 GB) — disputed/needs verification on Netlify's pricing page. — [dev.to comparison](https://dev.to/lazydev_oh/vercel-vs-netlify-vs-cloudflare-pages-2026-deep-comparison-with-real-numbers-8pl), [tech-insider](https://tech-insider.org/vercel-vs-netlify-vs-cloudflare-pages-2026/)

### Inferences
- Astro (static output) plus Cloudflare Pages is the lowest-cost, lowest-risk combo; GitHub Pages is also viable (not researched). Next.js static export and SvelteKit ship a runtime framework, so less JS-free than Astro (not sourced here).
- Astro's built-in image optimization and `@vercel/og`/satori-style build-time OG generation would fit, but I did not verify OG-image tooling.

### Gaps
- No official pricing pages fetched; hosting claims come from blog comparisons and may be stale.
- Next.js static export, SvelteKit, and GitHub Pages limits, and Open Graph image generation, not researched.

## 5. Memorable but lightweight examples

### Takeaway
Distinctive identity is achievable with typography, a strong palette, terminal/ASCII themes, CSS illustrations and generative SVG patterns at tens of KB.

### Cited Findings
- Terminal-themed portfolio at ~128 KB; another at ~13 KB template size pulling GitHub API data. — [dev.to 128 KB](https://dev.to/cod-e-codes/how-i-built-my-128-kb-terminal-themed-portfolio-site-and-template-52om)
- Single-file HTML/CSS portfolio with inlined CSS and SVG — [rjpr/portfolio](https://github.com/rjpr/portfolio/)
- CSS-only ASCII art snippets — [Speckyboy](https://speckyboy.com/css-javascript-ascii-artwork-snippets.md); CSS illustrations — [FreeFrontend](https://freefrontend.com/css-illustrations/); SVG pattern generators — [fffuel](https://fffuel.co/tttemplates)

### Inferences
- A cohesive combo: variable display font, OKLCH palette with color-mix hover states, @property-animated gradient, scroll-driven reveals, view-transition page changes, one small visibility-gated canvas/ASCII hero with a static fallback.

### Gaps
- No specific famous award-winning lightweight portfolios verified; licensing of snippets unverified.
