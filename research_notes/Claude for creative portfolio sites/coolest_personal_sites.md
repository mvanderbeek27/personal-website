# Coolest / most memorable developer personal websites: community picks, patterns, costs, recruiter risk

Method note: Reddit blocks direct fetching (old.reddit.com refused, www .json returned an HTML shell). The target thread was read in full through the Arctic Shift Reddit archive API (100 comments plus 19 more; "[removed]" comments are lost). Scores are archive snapshots. Weight ("Weight") labels below are my estimates from the technique, unless a source is cited. Most were not measured.

## Which sites are named in the r/webdev thread and similar threads?

### Takeaway
In the 2026 r/webdev thread the winner by far is Bruno Simon's drivable 3D portfolio. The runner-up, at the same score, is the deliberately ultra-plain motherfuckingwebsite.com. That split (spectacle vs. minimalism) recurs in every thread. Many other answers are self-promotion, which commenters call out. HN threads yield mostly blogs and quirky hobby sites rather than "coolest" lists.

### Cited Findings
Thread: r/webdev "What is the coolest personal website you've ever seen?" (March 2026, id 1rq2xrb). Top-level answers by score:
- Bruno Simon, https://bruno-simon.com/ (score 57 on the top-level post, the top answer). Commenters: "driving around in a little car through his resume is actually genius"; another says it "still runs surprisingly smooth in browser" — [Reddit thread](https://www.reddit.com/r/webdev/comments/1rq2xrb/what_is_the_coolest_personal_website_youve_ever/) (via [Arctic Shift archive](https://arctic-shift.photon-reddit.com/api/comments/search?link_id=1rq2xrb&limit=100))
- motherfuckingwebsite.com (score 88, top comment overall). It's a joke manifesto for plain HTML, not a personal site; a reply says it "really shows how less is more" — same thread
- https://adrienlamy.fr/ (score 25). Commenters say it was upgraded a lot. Replies: "Yummy mobile browser lag"; "Nothing to see on firefox mobile". One replier notes it uses `GPUShaderStage`, undefined in Firefox, fixed in newer three.js (three.js PR 32539), so it is a WebGPU/WebGL-heavy build. Others report it works on Pixel 8 and iPhone 16. Note: the site-ID mapping for these replies is ambiguous in the archive (the replies hang off the Lando Norris and Bruno Simon comments); treat the Firefox-mobile complaints as attached to the 3D sites generally — same thread
- https://lynnandtonic.com/archive/ (score 16): Lynn Fisher's site with 19 versions from 2007 to 2025; page itself is light — [fetched page](https://lynnandtonic.com/archive/)
- https://a.singlediv.com/ (also Lynn Fisher): "A Single Div", a CSS drawing project (one commenter "absolutely obsessed") — same thread, [fetched page](https://a.singlediv.com/)
- https://landonorris.com (score 6; the athlete's brand site, not a developer portfolio); a reply says it was a "3d websites in a nutshell. Who cares about accessibility, browser support or ux" (score 27) — same thread. It's on this list because the replies are about WebGL cost
- https://jms.dev/ (score 7 plus a duplicate 1; "not mine but love this one"): I couldn't fetch it (HTTP 403), so its content is unverified
- Marathon ARG sites https://unityispower.io/ and https://cryoarchive.systems/ (score 14): Linux-like terminal puzzles built to market a game; "the typing sound effect on the terminal gave me dopamine spike" — same thread
- https://www.openchaos.dev/: a "Daily Chaos" satirical newspaper where visitors vote on PRs and winners merge weekly. It showed GitHub API 401 errors when I fetched it — [openchaos.dev](https://www.openchaos.dev/)
- A terminal-style site where you navigate by typing commands: "simple but super memorable. Stuff like that usually stands out more than fancy animations" (score 3) — same thread
- http://www.rleonardi.com/interactive-resume/ (score 3): Rafael Leonardi's classic interactive resume
- Others: https://hackerman.nu (when fetched it was a bare "hackerMAN" Swedish placeholder; likely not what the commenter meant), https://berkshirehathaway.com/ (anti-design joke, score 4), https://davyvong.com/, https://www.hichipli.com/ship/, https://dollartiles.com/ (nothing verified)

Other threads:
- r/web_design "What's the best portfolio website you've ever seen?" (June 2025, 68 points, id 1l2woyj): agency sites daybreak.studio, basement.studio, studiofreight.com; https://minhpham.design/; https://www.igloo.inc/ ("the best I've ever seen", company site with a 3D earth; replies say "insanely cool"); https://satyajit.me (iOS on mobile, macOS on desktop); https://flo-bit.dev/; https://costas.design (vanilla HTML/CSS, "no one wants to waste their time"); https://hundredstudio.co.uk; https://canvascreative.co; https://wearetopsecret.com; galleries: awwwards.com, landing.love, readymag.com/examples, citizensoftheinter.net — [Reddit thread](https://www.reddit.com/r/web_design/comments/1l2woyj/) via [Arctic Shift](https://arctic-shift.photon-reddit.com/api/comments/search?link_id=1l2woyj&limit=100)
- HN "Ask HN: Share your personal website" (Jan 2026, 950 points, 2386 comments) has hundreds of links. Creative ones sampled: https://chrismorgan.info (announces a new "pure-CSS 3D space", handwriting, synthesised pipe organ), https://ben.gy (homage to old Apple with games and Easter eggs), https://joelcares.net (weird 3D animation), https://arielroffe.quest (Pokemon-style minigame), https://brynet.ca (hidden Easter egg), https://dustinbrett.com (desktop environment in the browser), https://benhouston3d.com, https://julianozen.com ("fun to mix 3D in"), https://nickbaily.com (retro 70s-90s design, AI-generated near real time), https://redfloatplane.lol (blog plus little arcade), https://sbondaryev.dev and https://anilturaga.github.io (interactive explorable articles), https://araesmojo-eng.github.io (resume plus CSS experiments, built to meet no-js.club) — [HN thread](https://news.ycombinator.com/item?id=46618714) (read via [Algolia API](https://hn.algolia.com/api/v1/items/46618714)). A community directory came out of it: https://hnpwd.github.io (only 13 sites when indexed) — [search result](https://hnpwd.github.io)
- HN "Ask HN: Good Examples of Personal Websites" (July 2024, 20 points): wiby.me, 1mb.club, brutalistwebsites.com, deadsimplesites.com — [HN](https://news.ycombinator.com/item?id=40989144)
- Curated lists: emmabostian/developer-portfolios (about 27.9k stars, 2,125 portfolios) lists terminal, WhatsApp-chat, iOS-style, Windows XP-style and OS-style folios plus carterogunsola.com (WebGL/three.js/Astro) and gilitz.com (3D game portfolio) — [GitHub](https://github.com/emmabostian/developer-portfolios); kohzy/awesome-personalsites — [GitHub](https://www.github.com/kohzy/awesome-personalsites); personalsit.es and Awwwards not fetched.
- Bruno Simon's repo, Folio 2025: https://github.com/brunosimon/folio-2025 (MIT, 2.1k stars, 931 commits)
- daedalOS (Dustin Brett's desktop environment): https://github.com/DustinBrett/daedalOS (MIT, about 13.1k stars)

### Inferences
- "Coolest" answers split into three camps: showpiece 3D (Bruno Simon, Lando Norris, igloo.inc), clever-concept sites (OS clones, terminals, ARG puzzles, single-div CSS art), and anti-design minimalism. A fourth camp, long-lived personal-site archives (Lynn Fisher), is recommended for craft.
- Marathon ARG sites and openchaos.dev are marketing or community projects, not portfolios. They're useful for idea mining but not as recruiter-facing models.

### Gaps
- I couldn't verify jms.dev (403), adrienlamy.fr (page returned only a title), or hackerman.nu's real concept. The Reddit scores come from an archive snapshot, so ranks may be slightly off.
- I didn't read personalsit.es, Awwwards' portfolio category or r/cscareerquestions threads; the r/Frontend queries returned no matching threads from 2024 onward.

## What recurring concepts appear?

### Takeaway
Seven patterns recur: drivable/3D worlds, OS/desktop simulations, terminal/CLI sites, games and minigames, interactive/explorable writing, handmade CSS art or zine-like personality sites, and Easter eggs. One-idea-per-site is the advice commenters give.

### Cited Findings
- Commenters say the best sites have "one unique idea instead of trying to show every skill at once", for instance a game mechanic, interactive story or weird UI — [r/webdev thread](https://www.reddit.com/r/webdev/comments/1rq2xrb/what_is_the_coolest_personal_website_youve_ever/); another: "the best portfolio sites don't try to do everything at once... clean, fast, and distinctive" — same
- 3D drivable world: Bruno Simon's Folio 2025 is a game-loop architecture (stages for input, vehicle physics, weather, wind, terrain, grass, snow, water, audio, UI, rendering); built with three.js and Vite; models are exported from Blender as GLB with ETC1S "GPU friendly" texture compression through gltf-transform and toktx — [GitHub](https://github.com/brunosimon/folio-2025)
- OS/desktop sim: daedalOS runs File Explorer, windows, taskbar, Winamp-style player, terminal with Python/JS/WASM, DOS/console emulators, Quake III, and Stable Diffusion wallpapers (WebGPU). Clocks and animated wallpapers render in Web Workers with OffscreenCanvas; file system lives in IndexedDB; AI chat agent runs on the browser's Prompt API or WebLLM — [GitHub](https://github.com/DustinBrett/daedalOS). Others: satyajit.me (macOS on desktop/iOS on mobile), plus a commenter on r/webdev who wanted to "make a fantasy OS" for their domain
- Terminal/CLI: named in the r/webdev thread and in the curated list (terminal.iabhinav.me, anuppradhan.in); ARG variants add keyboard sound effects (unityispower.io) — [developer-portfolios list](https://github.com/emmabostian/developer-portfolios), r/webdev thread
- Chat-style portfolios (WhatsApp-style) and AI chat features: list entry chat-portfolio-dhanushnehru.netlify.app; r/webdev thread had a heated side-argument about an "interactive resume with a chatbot". Detractors: a blank chatbot puts the burden on the recruiter and asks for sign-in — r/webdev thread; HN "Show HN: What if your personal website was ChatGPT?" (July 2026) had 1 point, 8 comments — [HN Algolia](https://hn.algolia.com/api/v1/search?query=coolest%20personal%20website&tags=story)
- Games and minigames: ben.gy (OG-Apple homage with games and Easter eggs), arielroffe.quest (Pokemon-style), redfloatplane.lol (arcade) — [HN thread](https://news.ycombinator.com/item?id=46618714)
- Interactive explorable writing: sbondaryev.dev ("inspired by explorabl.es"), anilturaga.github.io — HN thread
- Handmade CSS and illustration: Lynn Fisher's yearly redesigns, including folded-paper header (2020) and nesting-doll (2019), plus "A Single Div" CSS drawings; chrismorgan.info planning "pure-CSS 3D space" with handwriting and synthesised pipe organ — [lynnandtonic.com](https://lynnandtonic.com/archive/), [a.singlediv.com](https://a.singlediv.com/), HN thread
- Easter eggs: brynet.ca ("can you find the Easter egg? hint: Praetorian"), marzchipane.com, ben.gy — HN thread
- Participatory sites: openchaos.dev lets the community vote on pull requests; weekly merges; "the code is the website" — [openchaos.dev](https://www.openchaos.dev/)
- Brutalist/minimal/no-JS: motherfuckingwebsite.com was the top comment; wiby.me, 1mb.club, brutalistwebsites.com, deadsimplesites.com cited as inspiration; araesmojo-eng.github.io built to the no-js.club rules — r/webdev thread, [HN](https://news.ycombinator.com/item?id=40989144), HN Jan 2026 thread
- A related practice: a "colophon" is asked about in an HN thread (May 2026, 13 points) — [Algolia](https://hn.algolia.com/api/v1/search?query=personal%20website&tags=ask_hn&numericFilters=created_at_i%3E1704067200&hitsPerPage=15)

### Inferences
- Personality survives at several cost levels; the expensive pattern (3D world) is also the most copied, so it risks looking like a template by now.
- Several recent HN entries are "vibe coded with Claude" (the first creative comment says so), so spectacle itself is getting cheaper and less distinctive.

### Gaps
- No quantitative measurement of any site's page weight, CPU or GPU use; I did not profile any site.

## What do commenters criticize?

### Takeaway
Top criticisms: the content (projects, contact) is hard to find behind the spectacle; slow/laggy or broken on mobile and Firefox; accessibility; loading screens; "AI-sloppy" templates; self-promotion; and no point if nobody visits.

### Cited Findings
- Hard to find info: "Drove around for like 2 minutes and couldn't find any info about his work. People really need to remember their audience... recruiters and technical staff have other things to do" (score -12 but pointed); "If there is any actual content there, Bruno makes it exceedingly difficult to find" — r/webdev thread. Counter: "Click the map icon" — same
- Mobile lag/breakage: "Yummy mobile browser lag", "Nothing to see on firefox mobile", "this site barely runs on 2025 phone" (score 5), "didn't load at all for me" — r/webdev thread. A reply notes that three.js was missing `GPUShaderStage` support in Firefox (fix in three.js PR 32539) — same thread
- Accessibility and UX: "3d websites in a nutshell. Who cares about accessibility, browser support or ux. 3d shinyyyy" (score 27) — r/webdev thread
- Checklist of faults on a r/web_design sample site (score 21): loading screen, audio, mouse effect, screen reader can't see interactive (hidden) content — [r/web_design thread](https://www.reddit.com/r/web_design/comments/1l2woyj/)
- Template suspicion: "looks straight from shadcn and ai generated color palette"; a hiring agency lead said they often "assume it's a template" when polished and judge by the actual work — r/web_design thread. Also "terribly AI-sloppy... bad knock-off" for a self-promoted tool — r/webdev thread
- Self-promotion and off-topic: replies ("Wow way to plug your personal site", "how is that a personal website?") hit several posters — r/webdev thread
- "Nobody is ever using that so what's the point" and "Personal website? Haven't seen one since 2004" (score -11), with defenders citing indie web, Neocities, webrings — r/webdev thread
- Hiring-side opinions: a hiring agency lead says they scan portfolios daily and "most important factor is actually visual quality of work over portfolio design" — r/web_design thread; a hiring manager of juniors said they stopped looking at "learning react" portfolios because "they do not offer anything" (score 0) — same; other commenters said they skip candidates with no portfolio at all (r/web_design)
- A terminal-portfolio author (dev.to) concluded terminal UIs "require participation, while recruiters skim"; wants readability in 10 seconds; a blinking cursor asking to type "help" loses them; replaced it with large typography, clear sections and subtle motion — [dev.to](https://dev.to/zenoguy/why-i-ditched-terminal-uis-for-recruiters-57p7). The author gave no metrics.
- General search summary: forum voices say 3D can impress "only if they don't get put off by the load time", and that 3D is better as one project inside a plain portfolio; low-quality SEO pages also appear and should be weighted lower — [web search results](https://discourse.threejs.org/t/new-3d-portfolio-launch-400-hours-garrett-larson/76899) (single secondary source; opinion not data)
- HN "Did your personal website help you get hired?" (Sept 2024, 134 points, 105 comments): many say yes, mostly through blogs, interview talking points, side projects or forums, rather than visual spectacle; one says a personal site "probably hurt me more than helped"; another recommends: "Making your website more unconventional will result in more variance of opinion" — [HN](https://news.ycombinator.com/item?id=41656015)

### Inferences
- The failure mode for a recruiter-facing site is not "3D is bad" but "the visitor can't reach the projects within seconds". Sites that survive criticism provide a visible map/menu and a plain 2D route.
- Browser support (Firefox mobile/WebGPU) is a concrete, repeated risk of the newest three.js/WebGPU builds.

### Gaps
- No measured recruiter behaviour data (time on site, click-through); everything is anecdote.

## Which creative ideas are cheap on resources yet memorable? (with cost and recruiter-clarity notes)

### Takeaway
Cheapest memorable ideas: strong writing/voice, one signature interaction in CSS, Easter eggs, yearly-redesign archive, playful typography, and a small hidden minigame. The heaviest (3D world, OS clone, emulators, AI wallpapers) are the best-known but the worst bets for recruiter clarity unless a fast 2D path exists.

### Cited Findings
Cost key (my estimates unless cited): Low = static HTML/CSS, a few KB-hundreds of KB; Medium = JS UI framework or canvas 2D; High = continuous WebGL/WebGPU render or emulators.

| Idea / example | Weight (CPU/GPU/bandwidth) | Recruiter clarity risk |
|---|---|---|
| Plain HTML manifesto, motherfuckingwebsite.com | Very low (no JS) | Very clear; distinct only as a statement |
| Brutalist/no-JS/1mb-club sites (1mb.club, araesmojo-eng.github.io no-js.club) | Very low; the club caps page size at 1 MB / no JS | Clear |
| Single-div CSS art (a.singlediv.com) | Low (CSS only, per the project name; implementation not verified) | Fine as flair; needs real project content next to it |
| Yearly-redesign archive (lynnandtonic.com/archive/) | Light page, thumbnails only; each version has its own cost | Clear, shows craft and longevity |
| Pure-CSS 3D (chrismorgan.info planned) | Low-medium; GPU-composited transforms | Depends on content |
| Easter eggs (brynet.ca, ben.gy, marzchipane.com) | Near zero | None; hidden by design, which is the point |
| Terminal/CLI site | Low-medium (mostly JS text) | High risk: needs participation; mitigate with a visible "projects" list and click targets (dev.to author) |
| Retro OS-style UI (satyajit.me; many in developer-portfolios list) | Medium (JS windowing, lots of DOM) | Medium: recruiters must learn the metaphor |
| Minigame / arcade (arielroffe.quest, redfloatplane.lol, ben.gy) | Medium (canvas 2D) | Low if kept to a side page |
| Explorable articles (sbondaryev.dev, anilturaga.github.io) | Low-medium | Very good proof of skill; clear |
| ARG/terminal puzzle with audio (unityispower.io) | Medium | Marketing stunt; not a portfolio |
| WebGL/WebGPU 3D scene (adrienlamy.fr, landonorris.com, igloo.inc) | High: continuous GPU use; Firefox mobile failures reported | High |
| Drivable 3D world with physics (bruno-simon.com) | High: Three.js, vehicle physics, weather, grass/snow/water, compressed GLB/KTX textures; commenters say it "runs smoothly" yet others report mobile lag across 3D sites | High: "couldn't find any info" complaint; map icon exists |
| Full desktop OS with emulators (dustinbrett.com / daedalOS) | High on demand (emulators, Stable Diffusion wallpapers need WebGPU); offloads clock/wallpapers to workers | High: spectacle over projects unless guided |
| AI chat "ask my resume" feature | Server/LLM cost, latency | Debated; some recruiters like novelty, others dislike a blank prompt |

Sources for the table's cost claims: [Folio 2025 repo](https://github.com/brunosimon/folio-2025), [daedalOS](https://github.com/DustinBrett/daedalOS), [a.singlediv.com](https://a.singlediv.com/), [lynnandtonic.com](https://lynnandtonic.com/archive/), r/webdev thread comments on lag. Other rows are my estimates from the technique.

- Evidence that depth beats flash for hiring: the HN "did your website help you get hired" answers cite blogs, side projects and interview talking points; one recounts that interviewers asked technical questions about the website, why they chose particular solutions, and what trade-offs were made — [HN](https://news.ycombinator.com/item?id=41656015)
- Commenters recommend using 3D for one project inside an otherwise plain portfolio (secondary source above), "obsessive attention to performance and design fundamentals" and "clean, fast, distinctive" — r/webdev thread

### Inferences
- Best fit for a developer portfolio that must market projects: a fast, 2D, immediately legible page (name, role, 3-5 project cards with outcome and links in the first screen), plus one low-cost signature touch (CSS motion, Easter egg, small game, or a "make it interactive" demo of a project). Put a heavier showpiece (3D, OS, terminal) behind an optional link, or lazy-load it with a `prefers-reduced-motion`/low-power fallback.
- Spectacle that sacrifices clarity: drivable 3D world, OS clone, terminal-only navigation, loading screens, audio, scroll-jacking, blank chatbots, mouse-effects (the web_design checklist). Cheap and clear: Easter eggs, archives, explorable posts, brutalist pages.
- Because many sites now are AI-generated or "vibe coded", distinctiveness comes from the idea and voice rather than the polish.

### Gaps
- No real Lighthouse/CPU/GPU measurements were taken. If the report needs numbers, someone should run Lighthouse or Chrome Performance on bruno-simon.com, dustinbrett.com, and a CSS-only reference site.
- Awwwards' portfolio category, personalsit.es and r/cscareerquestions threads were not covered.
