# Design plan (pass 2)

Draft v1, 2026-12-01. Max approved amber and chose the 3D direction: a Blender workbench diorama (live, clickable) plus Blender-rendered stills. This is the design-plan pass from the brief's §9. No styling gets built until Max approves it or changes it. It's written before his reference sites arrive, so expect one revision when they do.

## Concept in one sentence

**A desk with one object for each project.** Click an object and the camera zooms in while a panel gives the details, leading with the number. A visitor sees all six projects at once, named, on the first screen ([[serial-position-effect]], [[hicks-law]]), and the zoom is the one memorable moment ([[von-restorff-effect]]).

| Project | Object on the desk |
|---|---|
| TREC 2025 DRAGUN | stamped newspapers and a magnifying glass |
| ScheduleBuild | a schedule whiteboard (one amber block) |
| LLM router | a graphics card with a power meter |
| Attention Galaxy | a glass orb holding a galaxy |
| Job Digest | a mailbox, flag up, letters out |
| Receipt splitter | a receipt spike and stacks of coins |

### How it's built
- `blender/diorama.py` builds the whole scene from primitives in the palette, then exports `public/diorama/diorama.glb` (Draco, about 235 KB) and Cycles renders: `poster.webp` (the no-WebGL fallback and loading image) and one close-up per project for the project pages. Rebuild with `blender -b --factory-startup --python blender/diorama.py` (`DIORAMA_SAMPLES` sets quality).
- `src/workbench/scene.ts` (three.js 0.187, about 156 KB gzipped, loaded after the page) renders only when something changes, so an idle desk costs nothing. Hover lifts an object, a click tweens the camera, and `setViewOffset` keeps the object centred beside the panel (right on desktop, a bottom sheet on phones). Portrait screens view the desk from the side so it fills the height.
- Labels are real links to `/projects/<slug>/` placed over the canvas, so keyboard, screen-reader and no-WebGL users get a plain list ([[jakobs-law]]). The URL hash deep-links a zoom (`/#llm-router`), and Back, Escape and Previous/Next all work.
- Under `prefers-reduced-motion` the camera cuts instead of flying.

### Still to do
- The hero above the desk: name huge in the display font, then the pitch line.
- The router toy could live in the router's panel, or on the meter (decide after seeing it).
- Polish: bake Cycles lighting into textures for a softer look, a better receipt model, a light idle motion (galaxy stars turning) if it stays cheap.

## Palette (5 colors + dark theme)

| Token | Light | Dark | Role |
|---|---|---|---|
| `--paper` | `#EEF1EF` pale sage-grey | `#13212A` deep slate-blue | page background |
| `--ink` | `#1B2A33` blue-slate | `#E6ECEA` | text, headings |
| `--signal` | `#E8A317` sodium amber | `#F2B33D` | the one accent: energy bars, the router's chosen model, focus ring |
| `--link` | `#2F6F73` deep teal | `#7DBDBF` | links and buttons |
| `--quiet` | `#5E6F72` | `#93A4A6` | secondary text, rules (checked ≥ 4.5:1 on paper) |

The amber is the "power LED". It appears only where energy or a choice is shown, so it stays special ([[von-restorff-effect]]). There's no gradient anywhere, and every pair will be checked for WCAG AA contrast before build.

## Type (2 families, self-hosted, subset WOFF2)

- **Display: Bricolage Grotesque** (variable). Used at weight 800 for the name and project numbers and 250 for the supporting line, so the contrast comes from extreme weights, not color. The name sits at about 4x body size on desktop and 2.6x on phone.
- **Body: Atkinson Hyperlegible Next.** It was designed for legibility, which suits a skimming recruiter on a phone. Its tabular figures handle every number, with no monospace labels.
- Two families with about 3 weights each, under 60 KB total after subsetting to Latin.

## Layout concept and wireframes (v0, superseded where the desk replaces the cards)

The desk now replaces the "Selected work" cards below. The router toy moves under the desk.

**Home, desktop (1440)**

```
+--------------------------------------------------------------------------+
| Maxwell Vanderbeek                         Work  Research  About  Contact|
|                                                                          |
| MAXWELL                                                                  |
| VANDERBEEK                     (display 800, huge)                       |
| CS, math and data science at Siena. I research LLM efficiency and        |
| retrieval, and I ship full products with AI.        (display 250)        |
| [ Resume ]  [ GitHub ]  [ Email ]                                        |
|                                                                          |
| +-- Try my router -----------------------------------------------------+ |
| | [ type a prompt...                                         ] [Route] | |
| |  (Explain recursion) (Prove the AM-GM inequality) (Translate "hi")   | |
| |                                                                      | |
| |  qwen 0.5B  ██████                          72.9 J   <- chosen (amber)| |
| |  llama 8B   ████████████████████████████   486.6 J                   | |
| |  85% less energy than always using the 8B model                      | |
| |  This is my research router's real classifier. How it works →        | |
| +----------------------------------------------------------------------+ |
|                                                                          |
| Selected work                                                            |
| +------------------------------------+ +-------------------------------+ |
| | 15% above median                   | | Founder, sole developer       | |
| | TREC 2025 DRAGUN RAG system        | | ScheduleBuild                 | |
| | Cited trust reports for news...    | | Students arrive with...       | |
| +------------------------------------+ +-------------------------------+ |
| +------------------------------------+ +-------------------------------+ |
| | 37% less energy                    | | 21,000 posts/s on 2 threads   | |
| | Difficulty-aware LLM router        | | Attention Galaxy  (replay)    | |
| +------------------------------------+ +-------------------------------+ |
| More: Job Digest · Receipt splitter                                      |
|                                                                          |
| Research   Sauer, Vanderbeek, Lim (2025). TREC 2025 proceedings. [PDF]   |
| About      3-4 sentences                                                 |
| Contact    Email · LinkedIn · GitHub · Resume                            |
+--------------------------------------------------------------------------+
```

**Home, phone (375):** a single column in the same order. The router box becomes full width, with the example prompts as a horizontal row of chips. The name sits on two lines at 2.6x. Selected work cards stack. The three contact buttons are 44 px tall and stay above the fold ([[fitts-law]], [[ux-numbers]]).

**Project page**

```
<- All work
37% less energy                         (display 800, the number first)
Difficulty-aware LLM router
Summer 2026 · Siena University · Python, scikit-learn, Ollama, NVML
[ Try it ]  [ Code ]  [ Paper/poster ]
Problem ......... 1 line
My role ......... 1 line
What I built .... 3-5 bullets
Result .......... the chart or demo (static SVG, energy bars in amber)
What I'd do differently
Next project: Attention Galaxy
```

Each card leads with its number, and the cards aren't identical: each one's number and role line differ in length, the cards have no shadows, and they're separated by space, not boxes ([[law-of-proximity]]).

## Motion

- **Opening splash (Max asked for it to be the sole focus on open):** on the first home-page visit of a session, the name and avatar fill the screen, centered on a soft amber glow, with everything else hidden. After about 2.6 s they fly (FLIP) into their normal hero spots while the nav and the rest of the page fade in. Any click, key, wheel or touch skips straight to the flight. It doesn't run under reduced motion, when the URL has a hash (nav links from project pages), without JS, or again in the same session, so recruiters never wait twice.
- **Hero intro (Max asked for an animated name and headshot):** the name's letters are forged in one by one: each rises in glowing amber and cools to ink over about 1.9 s. Only opacity and transforms animate (the glow is a pseudo-element copy that fades out), and the 3D desk waits until the intro has finished before loading, because both its three.js start-up and its first render froze the splash for about half a second each. Hovering a letter heats it back to amber and lifts it. The clay avatar pops in after the name as stop-motion (squash and stretch held on `steps(1)` frames, about 12 fps), "boils" like claymation while hovered, and tilts slightly toward the pointer on mouse and trackpad screens. Under `prefers-reduced-motion` the name and avatar are simply there.

- **On load:** the router box's two example bars fill once, staggered by 120 ms, using `transform: scaleX` only.
- **On a routed prompt:** the bars animate to their new widths in about 300 ms, and the chosen model's bar turns amber. The result must appear within the [[doherty-threshold]]; scoring is local, so it takes well under 50 ms.
- **Page transitions:** cross-document view transitions between home and project pages, as an enhancement only (Firefox ignores them, which is fine).
- **Ample motion everywhere else (Max, 2026-12-01: "make sure everything has ample motion on the page"):** this replaces the earlier "nothing else moves" rule. Nav links smooth-scroll to their section, and the sticky nav (frosted once scrolled) slides an amber underline to the section in view. Content blocks fade and rise in once as they scroll into view, staggered 90 ms per sibling; figurines pop in as stop-motion like the avatar and wiggle on hover. Buttons lift on hover and press in on click, links thicken their underline, volunteering photos zoom slightly, and pages cross-fade with view transitions. It all lives in `src/styles/motion.css` plus the script in `BaseLayout.astro`. Reveals start only after the intro splash, animate only opacity and translate (no layout shift), and are skipped when JS is off. Under `prefers-reduced-motion` everything is static and anchors jump.

## Easter egg

Adding `?joules` to the URL shows a small panel with this page's transfer size, plus a rough estimate of the energy it took to load it compared with one 0.5B and one 8B generation. It's cheap, and it's on-theme.

## Generic-look check

This plan avoids:
- Inter and Roboto
- purple and gradients
- cream + serif + terracotta
- near-black + acid accent
- eyebrow labels, "WORD — fragment" labels and 01/02/03 numbering
- arrows on every link
- identical rounded shadow cards
- fade-up on every section
- mono small labels

The risk to watch is "dashboard chrome": the router box must read as a friendly toy, not an admin panel. That means plain-language labels and rounded chips for the examples, and no grid lines.

**Remove-one-element candidate:** the nav bar. The home page may be short enough that the four section links aren't needed on desktop. Decide after seeing it.

## Open for Max

1. The desk's look: the objects, the palette on the desk, how close the zoom gets.
2. Light-first with dark mode following the system setting, or dark-first?
3. Fonts are fine to swap once the reference sites arrive.
