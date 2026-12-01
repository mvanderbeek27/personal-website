# Maxwell Vanderbeek: portfolio site

Astro, static output, no client JavaScript. Structure and content only; the visual design is pending approval. Styling lives in `src/styles/global.css` as CSS custom properties with neutral placeholder values.

## Commands

- `npm install`
- `npm run dev`
- `npm run build`
- `npm run check`

## What Max must do

- Drop the resume PDF at `public/resume.pdf`. The Resume buttons link to `/resume.pdf`.
- Set `EMAIL` in `src/site.ts` (currently a placeholder).
- Add a 1200x630 Open Graph image at `public/og-image.png`.
- Fill every `[TODO Max: ...]` marker: `grep -rn "TODO Max" src`.

## Adding a project

Add a Markdown file to `src/content/projects/`. The schema is in `src/content.config.ts`.
