# Design plan (pass 1, for Max's approval)

Draft v0, 2026-12-01. This is the design-plan pass from the brief's §9. No styling gets built until Max approves it or changes it. It's written before his reference sites arrive, so expect one revision when they do.

## Concept in one sentence

**The page reads like a measured result:** every project leads with its number, and the hero is the router itself, not a slogan. A visitor's first action is to try Max's research.

This follows the `frontend-design` rule that the hero should be the most characteristic thing about the subject. Max's thread is measured AI (joules per prompt, NIST scores, cents that add up), so the visual language borrows from instruments and power traces: horizontal energy bars, tabular figures, one warm signal color. It stays flat, light and quiet everywhere else ([[aesthetic-usability-effect]] gets earned through precision, not decoration).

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

## Layout concept and wireframes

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

## Motion (one moment)

- **On load:** the router box's two example bars fill once, staggered by 120 ms, using `transform: scaleX` only.
- **On a routed prompt:** the bars animate to their new widths in about 300 ms, and the chosen model's bar turns amber. The result must appear within the [[doherty-threshold]]; scoring is local, so it takes well under 50 ms.
- **Page transitions:** cross-document view transitions between home and project pages, as an enhancement only (Firefox ignores them, which is fine).
- **Nothing else moves:** no scroll reveals and no hover lifts. Under `prefers-reduced-motion` the bars appear at their final width.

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

1. Light-first with dark mode following the system setting, or dark-first?
2. Is amber right as the one signal color? Alternatives: signal red-orange `#E4572E` or electric blue `#2F6BFF`, with a cooler paper.
3. Fonts are fine to swap once the reference sites arrive.
