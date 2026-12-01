# Personal website: design brief

Draft v0, 2026-12-01. Claude wrote this from Max's resume (`~/temporary_projects/job-digest/resume/resume.yaml`), the vault's project notes and the research in `reports/Claude for creative portfolio sites.md`. Everything marked **[Max]** needs his answer or real data before building.

## 1. Goal

Get Max interviews for 2027 new-grad and Summer 2027 intern roles in AI/ML engineering, applied ML and data. The site markets his projects clearly and briefly; creativity is the tie-breaker, never the obstacle.

**Success test:** someone who has never seen the site opens it on a phone and, within 10 seconds, can say what Max does, name his strongest project and find its demo or paper. Within 30 seconds they can reach his resume PDF and email.

## 2. Audience, in order

1. **Recruiters** skimming from a resume or LinkedIn link: seconds of attention, often on a phone. They need the headline, the 3 strongest projects and the resume link.
2. **Hiring engineers and ML leads** who click through to judge depth: they need the problem, Max's role, the method, honest numbers, and code or a paper.
3. **Peers and people sent the link** (Slack, LinkedIn, email): they see the link preview card first.

## 3. Positioning

One line under his name, above the fold (chosen by Max 2026-12-01):

> CS, math and data science at Siena. I research LLM efficiency and retrieval, and I ship full products with AI.

The thread through his work: **measured AI** (energy per prompt, NIST metrics, code-checked receipt math) plus **shipping real products end to end**. Every project page should show a number.

## 4. Projects, best first

Six projects in Max's order (set 2026-12-01). The home page shows the first 3-4 and the rest sit under "More" ([[serial-position-effect]], [[hicks-law]], [[choice-overload]]). Clipping Studio is not on the site.

| # | Project | One line | Proof | Demo / link | Code |
|---|---|---|---|---|---|
| 1 | **TREC 2025 DRAGUN RAG system** (co-developer) | Writes cited reports that help readers judge whether online news is trustworthy | 15% above the field median on supportive evidence, near-zero contradiction; FAISS search over 11M MS MARCO docs; TREC 2025 paper | Paper, plus a sample generated report | Public: github.com/Syndicate-International/TREC2025 |
| 2 | **ScheduleBuild** (founder, sole developer) | Students bring conflict-free schedules to advising; advisors approve in the meeting; schools see demand | Pilot at Siena; Next.js, Supabase, Python catalog scraper | Screenshots or a short video with demo data only; public landing page | **Private: no code link** |
| 3 | **Difficulty-aware LLM router** (Siena research, Summer 2026) | Sends each prompt to the smallest model that can answer it well | 37% less generation energy than always using the largest model, over 19,952 held-out prompts; 5 local models (0.5B-8B) measured with CodeCarbon and NVML | **The router toy (section 6)** plus a chart of energy vs. quality | Public |
| 4 | **Attention Galaxy** (live data) | A live 3D galaxy of what Bluesky and Wikipedia are talking about right now | ~21,000 embeddings/s on 2 CPU threads; whole backend about 10% of one core | Recorded-hour replay on the site, behind a click (section 7a) | Public |
| 5 | **Job Digest** | Daily pipeline that finds new-grad jobs, scores them against his resume with Claude Haiku and tailors a resume with Sonnet | Runs daily on GitHub Actions | Write-up plus a sample digest | Public, after removing his resume and contact details from the repo |
| 6 | **Receipt splitter** | Photo of a receipt → Claude reads it, code checks the math to the cent, roommates claim items | Math checked in whole cents; retries once on a mismatch | Short screen recording | Public |

Still needed from Max per project: TREC (which parts were his, a sample report), ScheduleBuild (usage numbers, what can be shown), the router (quality-loss numbers next to the 37%).

**Each project page has the same parts:** problem (1 line) → Max's role → what he built (3-5 bullets) → the number → a demo, GIF or figure → stack → code or paper link → one thing he'd do differently. A recruiter can stop after the first three ([[chunking]]).

## 5. Site structure

One home page plus one page per project ([[jakobs-law]]: normal navigation, no metaphor to learn).

- **Home**
  - Hero: name, positioning line, three buttons: Resume (PDF), GitHub, Email. The signature touch lives here (section 6).
  - Selected work: 3-4 project cards, each with title, one line, one number and a thumbnail; the whole card is the click target ([[fitts-law]]).
  - Research: the TREC paper citation and the router research, linked.
  - About: 3-4 sentences. Siena, triple major (CS-AI, Math, Data Science), what he wants to work on next.
  - Contact: email, LinkedIn, GitHub, resume again ([[peak-end-rule]]: end on a clear next step).
- **/projects/<name>**: the case-study pages.
- **/resume.pdf**: the current resume, same file as applications.
- Optional later: a short writing page. Blog posts helped people get hired in the HN thread, but only if kept current.

## 6. Creative direction

The rule from the research: **one distinctive idea, cheap to run, never in the way** ([[von-restorff-effect]]). Polish alone is now cheap, so the idea and the voice carry the distinctiveness.

**Chosen: the router toy (Max, 2026-12-01).** The visitor types a prompt (or taps one of a few examples), and the site shows which model size the router would pick, its predicted difficulty, and the energy saved versus always using the 8B model, with numbers from his research.
- **Runs entirely in the browser.** No server and no LLM calls: the difficulty classifier ships as exported weights, e.g. TF-IDF vocabulary + Ridge/logistic coefficients as a compact JSON or binary. It's scored in a few lines of JS, and the energy figures come from his measured per-model table.
- **Budget:** loads on first interaction or idle, as an island. The target is under 150 KB for the model file; if the full vocabulary is bigger, prune it to the top features and report the accuracy drop honestly.
- **Honesty:** say plainly that it's the real router's classifier and that the energy numbers are his measured averages, not a live measurement. Show the example prompts' real routing from the held-out set.
- **Feasibility (checked in `~/LLM_Router`, public at github.com/mvanderbeek27/LLM_Router):** the deployed router is TF-IDF plus 10 handcrafted text features plus Ridge regression (Spearman 0.650), trained on the Hugging Face `agentlans/prompt-difficulty` dataset. Its energy table is measured per generation: qwen2.5:0.5b 72.9 J, llama3.2:1b 128.0 J, llama3.2:3b 221.8 J, llama3.1:8b 486.6 J. Both port directly to JS. Retrain or load the model, then export the vocabulary, idf and coefficients. Port the 10 features and check that the JS scores match Python on the held-out prompts.
- **Placement:** a compact version on the home page, and the full version on the router's project page.
- **Fallback:** without JS, or before it loads, show a static three-row example (easy, medium, hard prompt → model → energy).

**Plus one Easter egg** (near-zero cost). For example, the Konami code or a `?debug` query shows the site's own page weight and Lighthouse scores.

**Visual style** is set in the design-plan pass (section 9), not here. Constraints for that pass:
- No default AI looks: no Inter or Roboto, no purple gradient, no identical rounded cards, no fade-up on every section, no 01/02/03 numbering, no eyebrow labels, no cream + serif + terracotta, no near-black + acid green ([[claude-frontend-design]]).
- Dark and light themes, both deliberate.
- Body text that's easy to read on a phone; type with real contrast in size and weight.
- **[Max]** 3-5 reference sites he likes the feel of. Starting ideas from the research: lynnandtonic.com/archive (craft), an explorable-article style, brynet.ca or ben.gy (Easter eggs), and one very plain text site for contrast.

## 7. Constraints

**Performance budget** ([[lightweight-creative-web]], [[doherty-threshold]]):
- Initial transfer ≤ 250 KB on the home page; JS ≤ 50 KB gzipped.
- One or two self-hosted WOFF2 fonts, subset, under 60 KB total.
- Images in AVIF/WebP, lazy below the fold; project videos load on click.
- LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 on a mid-range phone; Lighthouse 95+ in all four categories.
- No third-party scripts. If analytics are needed, use one cookieless option.

**Accessibility:** keyboard navigation and visible focus, alt text, WCAG AA contrast, tap targets ≥ 44 px ([[ux-numbers]]), and no motion under `prefers-reduced-motion`.

**Sharing:** title, description and a 1200×630 Open Graph image per page, and a favicon.

**Stack:** Astro, static output, plain CSS with custom properties (Tailwind optional), islands only for the signature piece. Projects live in Markdown content collections so adding one doesn't touch code.

**Domain:** maxwell-vanderbeek.me (Max's choice). **Static host:** still open: Cloudflare Pages (free, no bandwidth meter) or Vercel Hobby (he already uses Vercel for ScheduleBuild).

## 7a. Hosting Attention Galaxy off the laptop

Max wants it hosted on the site without running on his computer. The current app is a Python backend (FastAPI WebSocket on :8765) that reads Bluesky Jetstream and Wikimedia EventStreams. It filters posts, embeds them with model2vec `potion-multilingual-128M` (int8, memory-mapped), clusters them, and translates on demand with CTranslate2 opus-mt models (~220 MB each). It uses about 1 GB of RAM and roughly 10% of one core. The React Three Fiber frontend builds to about 1.4 MB. Three ways to host it, pending Max's choice:

1. **Small cloud server.** Put the existing backend unchanged in a Docker image on a small always-on VM, such as Fly.io or Hetzner, with 1-2 GB of RAM. The site's galaxy page connects over `wss://galaxy.maxwell-vanderbeek.me`.
   - Gains: truly live, one shared galaxy for every visitor, translation keeps working, little new code.
   - Costs: roughly $4-7 a month (check current pricing), an account Max signs up for himself, and a server to keep alive.
2. **All in the visitor's browser.** The browser connects straight to Jetstream (WebSocket) and Wikimedia EventStreams (SSE, CORS allowed). Embedding and clustering run in a Web Worker, porting `filters.py`, `cluster.py` and the embedder (~1,200 lines) to TypeScript or WASM.
   - Gains: free, no server.
   - Costs: each visitor downloads a model; even a small potion model is tens of MB, too much except behind an explicit "Start" button. Each visitor's galaxy starts empty and takes a minute to form, translation is dropped, and it's the biggest job.
3. **Recorded replay.** Run the backend once over a recorded hour (`data/raw` already holds recordings) and save the cluster and event stream as a compressed file. The page then plays it back like live, labelled "recorded on <date>".
   - Gains: free, fully static, small to build, and it works forever.
   - Costs: not live.

**Chosen: 3, recorded replay only, free (Max, 2026-12-01).** No server and no monthly bill. Rejected: the cloud VM (monthly cost) and the browser-only port (big rewrite, heavy download per visitor).

Plan for the replay:
- **Export (in `~/live-data-project/attention-galaxy`):** add a mode that runs the backend over one recorded hour from `data/raw` at whatever speed the CPU allows. It writes every message the frontend would have received over the WebSocket (posts, edits, cluster updates, labels) with its original timestamp to one file, compressed with zstd or gzip. Pick an hour with clear, recognizable topics.
- **Player:** a small client in the frontend that reads the file and feeds those messages into the existing WebSocket message handler on their original timing. The scene code stays unchanged. Add playback speed (1x, 4x) and a loop.
- **Honesty:** a visible "Recorded <date>, <hour> UTC" label, and the project page says the live version runs locally.
- **Translation:** pre-translate the detail panel's sample posts at export time, or drop the translate button in replay mode.
- **Budget:** the galaxy page loads only after a click from its project page. Aim for a replay file under ~5 MB by keeping only what the scene draws (ids, cluster, short text, coordinates) and sampling posts if needed.

## 8. Privacy

- Show email, LinkedIn and GitHub only; no phone number or address.
- ScheduleBuild code stays private; screenshots use demo data only, never real student names (see the Siena ITS constraint in [[max]]).
- All other project code may be public (Max, 2026-12-01). Before publishing Job Digest, strip his resume, contact details and account names from the repo and its history, or publish a clean copy.

## 9. How it gets built (with Claude)

1. Max answers the **[Max]** items above.
2. Claude writes a design plan: 4-6 hex colors, typefaces with their roles, a one-sentence layout idea, and ASCII wireframes for home and a project page. Max approves it before any code.
3. Tokens go in CSS variables and `DESIGN.md`, linked from the project's `CLAUDE.md`.
4. Build one section at a time. Each round makes 2-3 visible changes, followed by browser screenshots at 375, 768 and 1440 px.
5. Build the signature piece last, as an island that can be removed cleanly.
6. Checks: Lighthouse, keyboard-only pass, reduced motion, a real phone, page weight against budget. Then a design review and a cut of one element.
7. The 10-second test with someone who hasn't seen it.

## 10. Open questions for Max

Decided 2026-12-01: positioning line, project order (no Clipping Studio), router toy, domain maxwell-vanderbeek.me, all code public except ScheduleBuild.

Still open:
1. 3-5 reference sites (Max is collecting them).
2. Static host: Cloudflare Pages or Vercel.
3. Per-project facts listed under section 4's table.
