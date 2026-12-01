# Recruiter and hiring-manager expectations for a new-grad developer portfolio site (US, 2026-27)

Evidence quality note: almost no controlled studies exist on developer portfolio sites. Most material is practitioner blogs, forum threads and vendor career content. Where I could not verify a figure, it is flagged.

## 1. How long do reviewers spend, and do they click portfolio links (recruiters vs hiring managers vs engineers)?

### Takeaway
The only rigorous attention data is for resumes (Ladders: about 7.4 s on the first screen). Portfolio-specific timing data is anecdotal (roughly 30 s to 2 min, "skim" behaviour). Recruiters rarely open portfolios outside front-end roles; hiring managers and engineers are more likely to open GitHub or a project README than a personal site.

### Cited Findings
- Ladders 2018 eye-tracking update: recruiters spend about 7.4 s on the initial resume screen, up from about 6 s in 2012. Simple layouts with clear sections and headings held attention; clutter, multiple columns, long sentences and missing headers hurt. Sample size not stated in the article. — [HR Dive](https://www.hrdive.com/news/eye-tracking-study-shows-recruiters-look-at-resumes-for-7-seconds/)
- The 2012 original ("6 seconds") PDF is hosted at BU. — [TheLadders EyeTracking Study](https://www.bu.edu/com/files/2018/10/TheLadders-EyeTracking-StudyC2.pdf)
- Caveat: one blog argues self-reported time per resume ranges from 8 s to 15 min, so 7.4 s is a specific measurement, not a universal benchmark. — [resumeheatmap](https://resumeheatmap.pages.dev/eye-tracking-study) (low-reliability source)
- Portfolio-specific time claims are anecdotal: "30 seconds to 2 minutes" and a design-recruiter describing scrolling past 90% of content. These come from design-portfolio blogs and a developer's self-reported analytics, not studies. — [uxdesign.cc](https://uxdesign.cc/ever-wonder-how-recruiters-look-at-your-design-portfolio-cc8dd1ecb698), [dev.to](https://dev.to/zansuken/most-developer-portfolios-get-rejected-in-7-seconds-heres-what-i-learned-fixing-mine-280p)
- Profy.dev survey (Aug 2021; author says 300+ recruiters and React leads contacted, "60+" responded; results only shown as charts, no percentages in text): most respondents said they would look at a candidate's website, but gave it little weight; whether a candidate without a site had lower chances was often "it depends". The author concludes a site rarely matters and can hurt (time sink, amateur design, stale links). Author sells job-prep courses; hypothetical scenario; a commenter questioned whether people underestimate outside influence. Pre-2024, React/front-end skew. — [DEV Community](https://dev.to/profydev/this-survey-among-60-hiring-managers-reveals-don-t-waste-your-time-on-a-react-portfolio-website-17ge)
- Who clicks: front-end recruiters often click personal sites; backend/infrastructure recruiters rarely. For backend, data and ML-platform engineers whose work is mostly private, LinkedIn, GitHub and resume cover the same ground. No measured click-through stats given. — [techinterview.org](https://www.techinterview.org/post/3233474627/personal-website-portfolio-engineers/?format=md) (single blog, opinion)
- Hiring-manager behaviour reported second-hand from Reddit: they look at GitHub repos for structure, test coverage and commit history. Claims of "most recruiters never open it" are unsourced; the article's own statistics (75% of resumes rejected by ATS, 99% of Fortune 500 use an ATS) have no cited source. — [dev.to dev_tips](https://dev.to/dev_tips/recruiters-arent-clicking-your-portfoliotheyre-looking-here-instead-2jah) (treat stats as unverified)
- Ask HN thread: one hiring manager said portfolios are rarely studied closely and tutorial projects like to-do apps do not stand out; others value git history quality, long-lived projects, open-source contributions and business-problem thinking. — [Ask HN: What projects do hiring managers like to see?](https://hn.svelte.dev/item/43134745)
- Dice (May 2025): hiring managers review GitHub for code quality, repo organization, consistent activity; a portfolio website is "optional". — [Dice](https://www.dice.com/career-advice/your-first-resume-and-portfolio-what-tech-hiring-managers-really-want-to-see)
- Market context: Indeed data cited by Axios: entry-level postings down about 7% YoY in Aug 2025; new-grad hiring at the 15 largest US tech firms down more than 50% since 2019 (May 2025 analysis cited by The New Stack); a Yahoo Finance piece cites LinkedIn showing entry-level hiring down 6% Dec 2025 to Feb 2026. — [Axios](https://www.axios.com/2025/09/25/jobs-market-ai-indeed-retail), [The New Stack](https://thenewstack.io/whats-happening-with-entry-level-development-jobs/), [Indeed Hiring Lab](https://www.hiringlab.org/2025/07/30/experience-requirements-have-tightened-amid-the-tech-hiring-freeze/)

### Inferences
- The site is a tie-breaker and a link target from resume/LinkedIn, not a gate. Its first screen must work within seconds, as the resume does.
- In a tight new-grad market, a missing or weak site costs little, but a strong one differentiates only if someone actually opens it; the resume and GitHub README must carry the same message independently.
- Likely audience split: recruiter (seconds, resume-first), hiring manager (1-2 min, wants proof of end-to-end work), engineer (reads README, code, decisions). The site should serve the first two quickly and link to depth for the third.

### Gaps
- No peer-reviewed or large-sample study of developer portfolio viewing time or click-through. No recent (2024-26) survey of US recruiters specifically on personal sites for new grads.
- Profy.dev chart values not extractable from text.

## 2. What makes a project showcase effective (structure, ordering, count)

### Takeaway
Show 3-6 (best-first) projects, each with problem, your role, stack, outcome/metrics, a live demo or GIF, and a code link; the README and a short case study must explain the project in about a minute. Tutorial clones signal nothing.

### Cited Findings
- Resume projects (2-3): state purpose, your role, technologies and outcomes; quantify even personal/school projects; deploy live (Netlify, Vercel, GitHub Pages); pin 3-6 best repos; READMEs with setup instructions and screenshots/GIFs. — [Dice](https://www.dice.com/career-advice/your-first-resume-and-portfolio-what-tech-hiring-managers-really-want-to-see)
- Site contents: landing with name and short intro, specific About, 3-6 substantive projects with context, key technical decisions and outcomes, resume link, email and LinkedIn minimum; "3 strong posts beat 30 weak ones". — [techinterview.org](https://www.techinterview.org/post/3233474627/personal-website-portfolio-engineers/?format=md)
- Fewer, stronger projects: 3-5 polished with live demos, source and written context beat 10+ basic ones (vendor/blog claim attributed to hiring-manager surveys, not verified). Reviewers often do not run code; a README that fails to explain the project in about 60 seconds loses them. Tutorial apps signal "completed a tutorial". Decisions and edge-case reasoning are worth more than cloned repos. Match projects to target role. — [Codecademy](https://www.codecademy.com/resources/blog/what-to-put-on-resume-website-portfolio), [MentorCruise](https://mentorcruise.com/blog/how-to-build-a-portfolio-that-gets-hiring-managers-to-care/), [Scrimba](https://scrimba.com/articles/how-to-build-a-web-developer-portfolio-that-gets-you-hired/amp/) (search-summary level; vendor content)
- Ask HN: a long-lived project you iterated on and shipped, meaningful commit messages, and open-source contributions are valued. — [Ask HN](https://hn.svelte.dev/item/43134745)
- Freecodecamp's review of fifty Reddit portfolios concluded the actual projects are "the real meat". — [freeCodeCamp](https://www.freecodecamp.org/news/i-reviewed-fifty-portfolios-on-reddit-and-this-is-what-i-learned-e5d2b43150bc/) (only headline seen via search snippet; not fully read)

### Inferences
- Suggested card format: one-line outcome, role/team size, stack chips, one metric, demo/GIF, "Code" and "Case study" links; case study expands problem, decisions, trade-offs, results, what you would change.
- The "best first, 3-6" convention is consistent across sources but rests on advice, not measured outcomes.

### Gaps
- No data comparing case-study format vs. simple cards on interview rates. Exact "3-5" origin survey not located.

## 3. What hurts

### Takeaway
Stale or broken content, heavy animation/gimmicks, generic templates, tutorial clones, unclear role focus, and non-designer sites that look unprofessional.

### Cited Findings
- Backfires: generic bootcamp templates, heavy animations/parallax, mission-statement filler, long tech lists and skill bars, stale content ("an abandoned site is worse than no site"). — [techinterview.org](https://www.techinterview.org/post/3233474627/personal-website-portfolio-engineers/?format=md)
- Maintenance, time sink and amateur design are the main risks of a site; a commenter said they rejected candidates over overengineered portfolio sites. — [Profy.dev / DEV](https://dev.to/profydev/this-survey-among-60-hiring-managers-reveals-don-t-waste-your-time-on-a-react-portfolio-website-17ge)
- Extra animation/scroll/clicks before reaching the work is bad (art/3D hiring managers; adjacent field, not software); "if you're sending me to your personal website, it better be really clear that your primary discipline is the role I'm hiring". — [search summary of 3D/creative hiring posts, e.g. Unreal Engine recruiter blog](https://www.unrealengine.com/blog/how-to-get-a-real-time-3d-job-according-to-industry-recruiters)
- Tutorial-clone projects (to-do apps, Titanic, MNIST, chatbot wrappers) are discounted. — [Ask HN](https://hn.svelte.dev/item/43134745), [MentorCruise](https://mentorcruise.com/blog/entry-level-machine-learning-jobs-how-to-land-your-first-role/)
- Resume layout rules also apply: clutter, multi-column and long sentences hurt. — [HR Dive](https://www.hrdive.com/news/eye-tracking-study-shows-recruiters-look-at-resumes-for-7-seconds/)

### Inferences
- Slow loading, broken demo links and mobile breakage were not backed by a specific study here; they follow from the "seconds, then leave" behaviour and the stale-link warning. Treat as reasoned, not evidenced.

### Gaps
- No quantified data on bounce vs. load time for recruiters; no source specifically on mobile breakage for recruiters.

## 4. Creative/unique sites: help or backfire?

### Takeaway
Creativity helps mainly for front-end/design-engineering roles where the site is itself the work sample; for CS, ML and data roles it is a risk unless content and speed come first. Make any flourish optional, never a gate.

### Cited Findings
- Site is most useful for front-end, design-engineering and product-engineering roles; for data/ML platform/backend, skip or keep minimal. — [techinterview.org](https://www.techinterview.org/post/3233474627/personal-website-portfolio-engineers/?format=md)
- Survey respondents said a site can show character, creativity and dedication, but GitHub can too. — [Profy.dev](https://dev.to/profydev/this-survey-among-60-hiring-managers-reveals-don-t-waste-your-time-on-a-react-portfolio-website-17ge)
- Counterpoint individual accounts: developers who built interactive/3D or terminal-style sites report recruiters engaging; one author later ditched terminal UIs for recruiters. Anecdotal. — [dev.to zenoguy](https://dev.to/zenoguy/why-i-ditched-terminal-uis-for-recruiters-57p7), [dev.to el1fe](https://dev.to/el1fe/how-i-built-a-portfolio-that-makes-recruiters-actually-stop-and-look-1e3n) (seen only as search listings, not read)
- Hiring managers in creative fields favour platforms with familiar structure that speeds review. — [3D hiring search summary above](https://www.unrealengine.com/blog/how-to-get-a-real-time-3d-job-according-to-industry-recruiters)

### Inferences
- A distinctive visual identity (typography, color, one memorable interaction) is low risk; navigation-altering novelty (3D worlds, terminal-only UIs) is high risk for a general SWE/ML audience.
- I did not find direct Reddit/HN threads fetched in full on r/webdev or r/recruitinghell; Reddit evidence here is second-hand.

### Gaps
- No primary Reddit threads read; no named hiring-engineer essays (Josh Comeau, Pragmatic Engineer) found on this topic in my searches.

## 5. Practical must-haves (resume PDF, contact, links, OG cards, domain, accessibility)

### Takeaway
Sources agree on: downloadable PDF resume, email and LinkedIn/GitHub links, short bio, and a custom domain. I found no citable source for Open Graph cards or accessibility in this context.

### Cited Findings
- Short bio, downloadable PDF resume, project gallery, contact info, GitHub and LinkedIn links; optional technical blog. — [Dice](https://www.dice.com/career-advice/your-first-resume-and-portfolio-what-tech-hiring-managers-really-want-to-see)
- Email and LinkedIn at minimum, no web contact forms; custom domain about $12/year; quarterly 15-minute review; 4-8 hours typical build (20-40 hrs front-end showpiece). — [techinterview.org](https://www.techinterview.org/post/3233474627/personal-website-portfolio-engineers/?format=md)
- Put the site URL on LinkedIn; recruiters see it there. — [Reddit via search summary](https://www.codecademy.com/resources/blog/what-to-put-on-resume-website-portfolio) (weak, second-hand)
- Review repos for exposed credentials before sharing. — [MentorCruise](https://mentorcruise.com/blog/entry-level-machine-learning-jobs-how-to-land-your-first-role/)

### Inferences
- OG/Twitter cards, canonical title/description, favicon, and WCAG basics (contrast, keyboard nav, alt text, reduced-motion) are standard web practice and cheap; justified on first principles since links are pasted into LinkedIn/Slack/email, but not evidenced by hiring sources.

### Gaps
- No hiring-source evidence on OG preview cards, SEO, or accessibility affecting recruiter outcomes.

## 6. Presenting AI/ML projects

### Takeaway
Employers discount notebooks and tutorial datasets; they want a deployed, usable demo on original data, with honest evaluation, failure cases and data-cleaning work visible.

### Cited Findings
- Test: can a hiring manager open the repo and find a deployed, serving model; a Kaggle notebook alone fails; tutorial projects (MNIST, Titanic, chatbot wrappers) fail screening; show data cleaning and feature engineering; add monitoring such as drift detection; a GIF or live Streamlit/Hugging Face Space; README first (under 60 s first pass); Docker + CI/CD cited as a minimum stack by one source. — [MentorCruise ML entry-level](https://mentorcruise.com/blog/entry-level-machine-learning-jobs-how-to-land-your-first-role/), [MentorCruise AI portfolio](https://mentorcruise.com/blog/career-roadmap-how-to-build-an-ai-portfolio-that-gets-you-hired/) (single vendor; opinion)
- Demand signal: one cited survey says 87% of hiring leaders value AI experience and nearly a quarter of postings require it (WSJ via search summary); CompTIA 2025 via Dice: 35% of AI-related hiring is for 0-3 years experience. — [The New Stack](https://thenewstack.io/whats-happening-with-entry-level-development-jobs/), [Dice](https://www.dice.com/career-advice/the-truth-about-breaking-into-tech-right-now)

### Inferences
- Reasonable ML card contents: task and dataset provenance, baseline vs. model metric, eval method and failure cases, latency/cost per request, limitations (a lightweight model card), link to demo and code. These are practice-derived, not tied to a hiring study.

### Gaps
- No hiring-manager source specifically endorsing model cards or cost reporting for new grads; no HackerRank/Stack Overflow survey data retrieved on portfolio use.
