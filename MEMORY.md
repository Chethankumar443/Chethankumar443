# Project Memory — GitHub Profile & Portfolio README Generator

## Project Overview
Automated, minimalist GitHub Profile README (`README.md` & `portfolio.readme.md`) built as a cohesive set of pure-CSS animated SVG cards using Node.js (ESM), `Bricolage Grotesque Variable` typography, and a Cream + Forest Green dual-theme palette.

## Technology Stack
- **Runtime:** Node.js (ES Modules, >= 22)
- **Typography:** Bricolage Grotesque Variable (subsetted base64 via `subset-font` + `@fontsource-variable/bricolage-grotesque` when installed, with graceful font-family fallback offline)
- **Icons:** `simple-icons` (with clean inline 1.5px stroke SVG fallback)
- **Automation:** GitHub Actions (`.github/workflows/profile-cards.yml`) + GitHub GraphQL API

## Project Architecture
- `profile/config.json` — Single source of truth for user bio, focus, stack, projects, social links, and palette
- `profile/fetch.mjs` — Fetches live contribution calendar, commits, PRs, issues, stars, repos, and language sizes via GitHub GraphQL API
- `profile/render.mjs` — Renders all 9 square-based sections (32 light & dark SVGs: `header`, `about`, `stack`, `stats`, `languages`, `streak`, `projects-heading`, `project-0..3`, `link-0..3`, `footer`) into `profile/cards/`, writes `README.md` and `portfolio.readme.md`, and builds `profile/preview.html`
- `.github/workflows/profile-cards.yml` — Daily cron + manual + push-triggered workflow

## Implemented Features
- `profile/config.json` — Personalized profile data for `Chethankumar443` (`Chethan Kumar Jagadish Ulavi`, Mangalore, Karnataka), IndiaSkills 2025 Bronze & 2027 Gold focus, 4 projects (`Brand-Sage-Skills`, `ClipCut`, `VC-Studios`, `Chethankumar443`), social links (Instagram, GitHub, LinkedIn, X), `Bricolage Grotesque Variable` font config, and Cream + Forest Green light/dark themes.
- `profile/avatar.jpg` & `profile/avatar-grid.json` — Uploaded portrait cropped and quantized into a 40×40 7-shade green square grid.
- `profile/fetch.mjs` — GitHub GraphQL fetcher with graceful zero-token exit, including recent project commits (`recentCommits`) sorted by `PUSHED_AT`.
- `profile/render.mjs` — Renders 30 animated square-based SVG cards (light & dark across `header`, `about`, `stats`, `languages`, `streak`, `projects-heading`, `project-0..3`, `link-0..3`, `footer`; `stack` card removed per user request), `README.md`, `portfolio.readme.md`, and `profile/preview.html`.
- `.github/workflows/profile-cards.yml` — Automated daily GitHub Actions workflow.

## Development Progress
- Completed and verified local SVG generation and XML validation (30/30 SVGs valid).

## Technical Decisions
- **Cream & Forest Green Palette:** Chosen over red-on-black to establish a distinct, editorial aesthetic.
- **Architectural Bento Layout:** Consolidated into Hero & Focus, Telemetry + Sparkline, Stack & Languages, 52-Week Activity Heatmap, 3 Selected Work cards, and a minimal Links strip.
- **Graceful Offline/CI Font & Icon Handling:** Renderer embeds subsetted base64 fonts and `simple-icons` when `node_modules` is present, and falls back cleanly offline so local verification always works.

## Dependencies & Configuration
- Target GitHub user: `Chethankumar443`
- Environment variable (in GitHub Actions): `GITHUB_TOKEN` (built-in)

## Known Issues & Limitations
- LinkedIn and unindexed GitHub repo metadata could not be fetched in the offline sandbox; `profile/config.json` contains clean editable placeholders for project descriptions and stack.

## Pending Tasks
- Push to `Chethankumar443/Chethankumar443` on GitHub and run `npm install` (for `package-lock.json` + embedded base64 font subsetting in CI) and trigger the GitHub Actions workflow to populate live GitHub stats.

## Next Steps
- Review `profile/preview.html` locally in a browser.
- Run `npm install` online to generate `package-lock.json` and embed subsetted `Bricolage Grotesque Variable` base64 fonts.
- Push to your `Chethankumar443/Chethankumar443` profile repo and run the `Profile Cards` GitHub Action.
