# Claude's capabilities and limits for building creative personal portfolio websites (as of 2026-12-01)

Scope note: about 12 tool calls. Reddit, X and YouTube were not reachable via search (the engine did not index them), so developer reports come from blogs, dev.to, Substack, HN-derived write-ups and the Three.js forum. Anthropic's published guidance was read first-hand.

## 1. What do developers report about building portfolio/personal sites with Claude?

### Takeaway
Reports are mostly positive on speed (a clean one-page site in about an hour; a CMS "almost first try"), but consistently say vague prompts give generic results and that taste and direction must come from the human. Complex 3D or animation details cost real debugging time.

### Cited Findings
- A step-by-step guide says a vague "build me a portfolio" yields something generic. It recommends sketching sections in visitor order, writing one full prompt, then refining one section at a time with small, checkable requests. It also recommends testing mobile explicitly ("responsive layout isn't automatic"), replacing placeholder copy, and estimates about an hour for a clean one-page site. — [websitesetup.org](https://websitesetup.org/build-a-portfolio-website-with-claude-code/)
- A developer who rebuilt their site in Claude Code over two weeks (after about four months of experiments) reports Claude built a small CMS with admin panel, image uploads and project editor "almost first try". A 3D envelope contact-form animation failed (flap clipped through the container) and cost a full night before being simplified to one fold. Their lesson: work shifts from design speed to articulating what "right" looks like; taste can't be outsourced. — [Spoony Vu, Substack](https://spoonyvu.substack.com/p/how-i-re-built-my-personal-website)
- A search summary of portfolio write-ups lists stacks used with Claude Code: Next.js + Tailwind (one-prompt build, dark mode, animations) and Astro + Tailwind; Vercel auto-redeploy from GitHub. It also noted a designer warning that many Claude-built sites pile on interactions so "every single scroll does something". This came from a search summary of linked posts, not verified in the original text (the websitesetup.org page does not contain it). — [DEV: Next.js/Tailwind portfolio in 5 minutes](https://dev.to/ayyazzafar/claude-code-built-my-portfolio-in-5-minutes-nextjs-tailwind-css-from-one-prompt-50hp), [Medium: portfolio with chatbot](https://medium.com/@lovely.mcinerney/built-a-portfolio-site-with-my-own-ai-chatbot-using-claude-code-66ca39ae15b7)
- Show HN analysis by Adrian Krebs: submissions roughly tripled, tied by the author to the rise of Claude Code; 15 "AI-like" patterns across 500 posts; gradients 28%, unmodified shadcn/ui defaults 23.5%, centered titles 23.5%, always-dark mode 20.3%, templated 3/6-card feature grids 20.1%. He stresses the patterns are not proof of AI and the problem is "using what AI outputs as is". — [Gigazine summary, 2026-04](https://www.gigazine.net/gsc_news/en/20260423-design-slop)

### Inferences
- The realistic ceiling for a first-pass Claude site is competent but templated; distinctiveness comes from the brief, references and iteration.
- A portfolio is a good fit (small, content-light, self-contained), which is why many people ship one.

### Gaps
- No Reddit r/ClaudeAI / r/webdev, X, or YouTube material retrieved. No quantitative success/failure rates for portfolio builds.

## 2. The "AI slop" look and Anthropic's own guidance (frontend-design skill)

### Takeaway
Anthropic itself names the cause (distributional convergence: Inter, purple gradients on white, minimal animation) and ships a `frontend-design` skill plus a ~400-token aesthetics prompt. The newest version of the skill is more process-driven: design plan first, explicit list of default "tells" to avoid, one orchestrated motion moment, restraint.

### Cited Findings
- Claude blog (2025-11-12): unguided landing pages converge on Inter, purple gradients on white and minimal animation because safe choices dominate training data. Claude is steerable by explicit direction. Skills load guidance on demand without permanent context cost. — [Improving frontend design through Skills](https://claude.com/blog/improving-frontend-design-through-skills)
- Same post, dimension guidance: Typography: avoid Inter/Roboto/Open Sans/Lato/system fonts; pair high-contrast families (display + mono, serif + geometric sans); extreme weights (100/200 vs 800/900, not 400 vs 600); size jumps of 3x+ ; commit to one distinctive font. Color: CSS variables, dominant color plus sharp accent, not timid even palettes; draw from IDE themes and cultural aesthetics. Motion: CSS-only for HTML, Motion library for React; one orchestrated page load with staggered `animation-delay` reveals beats scattered micro-interactions. Backgrounds: layered gradients, geometric patterns, contextual effects instead of flat color. Reminder to vary light/dark and fonts since Claude still converges (Space Grotesk named). Results shown as before/after images, no quantitative metrics; typography alone gave a large visible improvement. — [same post](https://claude.com/blog/improving-frontend-design-through-skills)
- Same post: `web-artifacts-builder` skill gives claude.ai artifacts a React + Tailwind + shadcn/ui stack bundled to a single file with Parcel. — [same post](https://claude.com/blog/improving-frontend-design-through-skills)
- Current `anthropics/skills` `frontend-design` SKILL.md (fetched raw 2026-12): role of studio design lead; ground design in the subject's own world and real content; hero should be the most characteristic element of the subject, not big-number + gradient; Pass 1 is a design plan (4-6 named hex colors, typeface roles, one-sentence layout concept, ASCII wireframes) reviewed against generic output before building; Pass 2 builds; keep boldness in one memorable element, quality floor (responsive, focus states, reduced motion, contrast), screenshot review if possible, "remove one element" before finishing. — [raw SKILL.md](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md)
- Same SKILL.md lists defaults to avoid: cream + serif + terracotta (near #D97757, Anthropic's own accent); near-black + acid green/vermilion; broadsheet hairline-rule look; identical rounded cards with same soft shadow and gradient washes; template chrome (tracked all-caps eyebrows, middle-dot meta strings, "WORD — fragment" labels, arrows on links, #0B0B0B/#111 near-black, mono small labels). Anti-patterns: accenting one word in a headline, 01/02/03 numbering on non-sequences, fade-and-slide-up on every section, hover transitions on every card. Rule: follow the brief exactly if it asks for a default look; don't spend open axes on defaults. — [raw SKILL.md](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md)
- DesignArena analysis of 64,000+ generated sites mapped per-lab styles; Anthropic associated with "dark, glowing, purple" (company-level, not per-model). — [Digg summary](https://digg.com/ai/l16co22b)
- HN-reported observations of Claude Design output: monospaced numbers, italic serif headings, blue/purple/green schemes with glow effects, many nested rounded rectangle outlines. — [Northeast Times](https://northeasttimes.com/2026/07/31/ai-design-tools-are-making-every-website-look-the-same/) (secondary; I could not open the original thread)

### Inferences
- The slop vocabulary has shifted: the 2025 tell was Inter/purple; by 2026 the tells include cream/serif/terracotta, near-black + acid accent, eyebrow labels, and em-dash labels. The skill now tells Claude to avoid even the "anti-slop" clichés.
- Practical use for a portfolio: install the skill, but also supply subject-specific content, references and a named palette/type system, since the skill itself says open axes should not default.

### Gaps
- Exact install path/command of the official plugin not verified (the `claude-code` repo path I tried returned 404; the `anthropics/skills` path worked).
- Full ~400-token prompt text not captured verbatim.

## 3. Techniques Claude is good/bad at; feedback loops

### Takeaway
Claude is strong at mainstream stacks (Next.js/Astro + Tailwind, CSS animation, SVG, components) and weak on cutting-edge or complex 3D (WebGPU/TSL) and on judging visuals without seeing them. Screenshot loops (Playwright MCP) and a written design system are the main fixes.

### Cited Findings
- Three.js forum thread (2026): LLMs tend to import an older Three.js (e.g. v160) due to knowledge cutoff; v170+ features such as TSL nodes cause problems; "very volatile on webGPU" (one user had Claude convert to GLSL to verify then back); one user got to ~95% of a commercial app then hit unfixable code; consensus that AI speeds the easy layer but state, performance and edge cases still need real skill. Evidence is anecdotal forum posts and may reflect older models. — [Three.js discourse](https://discourse.threejs.org/t/is-ai-taking-over-the-visual-portfolio-side-of-three-js-what-domains-still-need-real-3d-engineering/91159.md)
- Performance caution: a 3D canvas fine on dev machine can struggle on mid-range mobile. — [Hashnode forum](https://hashnode.com/forums/thread/what-is-3d-performance-on-the-web)
- Design skills work "blind"; they never see what the browser renders, hence pairing with Playwright screenshot loops. Typical loop: dev server, screenshot at 375/768/1440, critique, fix. One practitioner claims UI is nailed in 2-3 iterations. — search summary of [claude-codex.fr Playwright workflow](https://claude-codex.fr/en/mcp/workflow-design-playwright/), [DEV: closing the agentic design loop](https://dev.to/ashmortar/the-eyes-have-it-closing-the-agentic-design-loop-3819) (not individually fetched)
- DEV post "What I do before letting Claude Code touch web app design": write the spec in Markdown first; define design system (Tailwind config/CSS custom properties) before components; keep a `DESIGN.md` (tokens in YAML frontmatter, rationale in body) referenced from CLAUDE.md; reference named systems (shadcn/ui Card) not "modern and clean"; define interaction states; decide dark mode early; give screenshot-based feedback; limit each round to 2-3 visible changes; state what not to touch to prevent layout drift; verify at 375px. — [kent-tokyo, DEV](https://dev.to/kent-tokyo/what-i-do-before-letting-claude-code-touch-web-app-design-53n0)
- Claude's default stack bias: shadcn/ui reportedly a Claude Code favorite and 23.5% of Show HN sites used unmodified shadcn defaults. — [Gigazine](https://www.gigazine.net/gsc_news/en/20260423-design-slop)
- A scroll-animation/complex 3D case: the author's 3D envelope fold bug took a night. — [Spoony Vu](https://spoonyvu.substack.com/p/how-i-re-built-my-personal-website)

### Inferences
- For a lightweight portfolio, prefer CSS/SVG/Motion or GSAP and a small, self-contained WebGL shader over a large Three.js scene; pin a Three.js version and give Claude the docs (e.g. threejs.org/docs/llms.txt exists) if you use it.
- Verification should cover reduced motion, mobile, and Lighthouse; Claude will not volunteer these.

### Gaps
- No retrieved evidence on GSAP/ScrollTrigger, shaders, Figma MCP or 21st.dev specifically (searches returned nothing relevant; one 21st.dev MCP exists in this environment but I did not evaluate its output). No controlled comparison of screenshot-loop vs no-loop quality.

## 4. Benchmarks and model comparisons

### Takeaway
Claude Opus 5.5/Sonnet 5.5 lead Arena's Code/WebDev style board as of 2026-11-30, but Design Arena rankings are mixed and within noise; individual taste varies.

### Cited Findings
- Arena Code Arena Image-to-WebDev (updated 2026-11-30): #1 Claude Opus 5.5 (Max) 1,765 (±17, 1,609 votes) of 73 models; #2 Claude Sonnet 5.5 (xHigh) 1,744; #3 Claude Fable 5.1 (Max) 1,724; #4 GPT-6 Astra 1,718; #5 GPT-6.1 Sol 1,699. — [arena.ai](https://arena.ai/leaderboard/code/image-to-webdev/models/claude-opus-5.5-max-38yw)
- Mid-Aug 2026 (older model): Arena WebDev had Claude Opus 5 first; Design Arena website board had Kimi K3 first with Opus 5 and others within about 10 Elo, smaller than confidence intervals; author's own four-brief test: GPT-5.6 Sol won two, Opus 5 won one and tied one; advice: use leaderboards to pick which models to try, generate from several models, constrain with positive constraints (custom color scale), don't trust one generation. — [Thomas Wiegold](https://thomas-wiegold.com/blog/best-llm-frontend-design/)
- Design Arena mirrors (unverified, third-party): Oct 2026 Opus 5.5 third (~1338-1342) behind Meta Muse Spark 1.3 and Kimi K3; June 2026 Opus 4.6 leading (1340); July 2026 tracker listed GLM 5.2 first, "Claude Fable 5" second. — [Towards AI](https://pub.towardsai.net/which-ai-model-is-best-for-web-design-5-picks-for-2026-6b7b5abfb937), [BenchLM](https://benchlm.ai/benchmarks/designArenaWebsite); I could not load Design Arena live.

### Inferences
- Claude is top tier on web design but not uniquely so on Design Arena; crowd preference rewards polish, not necessarily distinctiveness.

### Gaps
- Current live Design Arena rank not verified; mirrors disagree on date and order.

## 5. Recommended workflow (synthesis of sources above)

### Takeaway
Brief and tokens first, design plan reviewed before code, one section at a time, screenshot loop with viewport matrix, then Lighthouse and polish.

### Cited Findings
- Plan sections in visitor order, one big prompt, small refinements, test mobile, real copy, deploy, pre-launch speed check. — [websitesetup.org](https://websitesetup.org/build-a-portfolio-website-with-claude-code/)
- Design system and `DESIGN.md` before components; 2-3 visible changes per round; scoped edits. — [kent-tokyo](https://dev.to/kent-tokyo/what-i-do-before-letting-claude-code-touch-web-app-design-53n0)
- Two-pass: design plan (hex palette, type roles, ASCII wireframes), self-review vs generic, then build; remove one element at the end. — [frontend-design SKILL.md](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md)
- Name distinctive fonts and a dominant+accent palette in the brief; one staggered page-load reveal. — [Claude blog](https://claude.com/blog/improving-frontend-design-through-skills)

### Inferences
- Suggested portfolio recipe: (1) write brief with your own content, 3-5 reference sites, constraints (performance budget, no JS framework or Astro static); (2) have Claude produce the design plan and wireframes, you approve; (3) tokens in CSS variables + DESIGN.md linked from CLAUDE.md; (4) build with frontend-design skill + Playwright screenshots at 375/768/1440; (5) add one signature interaction (not scroll-jacking everywhere); (6) Lighthouse, reduced-motion and keyboard checks; (7) remove an element and re-read the copy yourself.

### Gaps
- Lighthouse-with-Claude workflow not sourced; no tested prompt library. Reddit/YouTube workflows not found.
