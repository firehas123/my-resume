# Review: resume site rebuild

Everything below is on the branch **`redesign/nextjs-site`**, pushed to GitHub and ready
to merge into `main`. See **"Publishing"** at the end: there is one Vercel step
only you can do.

> **Important:** your old Vercel address (my-resume-seven-coral.vercel.app) already
> returns Vercel's `DEPLOYMENT_NOT_FOUND`, and GitHub shows no Vercel deployment of this
> repo since November 2024. The Vercel project seems to have been deleted or disconnected
> from GitHub, so **pushing does not deploy anything right now**, not even to `main`.

## What was built

A Next.js 16 (App Router, TypeScript) site at the repo root, replacing the old
single `index.html`.

- **Home page**, sections in the requested order: header → hero (with a canvas
  dot field) → sliding company strip → About (black band, photo background) →
  Experience (light band, large cards with expandable highlights) → Projects
  (one tab per language group) → Skills cloud → Education and certifications →
  "Get in touch." → footer.
- **`/projects/[slug]`**: one statically generated page per public repo, with an
  optional Markdown write-up from `content/projects/<repo-name>.md`.
- **`/contact`**: labelled form with validation, success/error states and a
  honeypot. It sends through Web3Forms (public access key in `profile.json`,
  overridable with `NEXT_PUBLIC_WEB3FORMS_KEY`); the email address is never shown.
- **`/impressum`, `/datenschutz`**: name, Nuremberg, contact via the form, and the
  privacy notes for hosting, the form and the visit counter; linked from the footer.
- **Dark and light themes**: dark by default, follows the system setting until the
  switch is used, then remembered (localStorage). An inline pre-paint script means
  there is no flash of the wrong theme, and colours cross-fade in 250ms.
- **MHC logo** as a reusable component (exact artwork, takes the text colour), in the
  header (26px, links to the top of the home page) and on the loading screen.
  Favicon from the provided artwork.
- **Loading screen**: first visit per browser session only. M, then H, then C draw
  with a thin accent line, then the background fades while the logo travels into
  its place in the header.
  It takes 1.4s and is pure CSS, so it never waits on JavaScript. It's skipped with
  reduced motion, and the real page is rendered underneath from the start.
- **Cursor effect** (`src/hooks/usePushField.ts`): pills move away before the cursor
  reaches them, neighbours share the push, and a soft spring returns them with a
  slight overshoot. (Updated 2026-10-06: the company strip no longer has this effect or a hover pause; it never stops. See "Company logos" in README.md.) Originally the company strip got a much gentler version and paused on
  hover. On touch screens a tap sends a ripple. It uses requestAnimationFrame and
  transforms only, pauses off screen, and is off with reduced motion.
- **Data**: `src/data/profile.json` (from the PDF), `scripts/sync-projects.mjs` →
  `src/data/projects.json`, `src/data/overrides.json`.
- **SEO basics**: titles and descriptions, link-preview image (headshot),
  `sitemap.xml`, `robots.txt`.
- Docs: `README.md` (commands and how-tos), `CLAUDE.md` (purpose and rules).

## Commands

```bash
npm install      # once
npm run dev      # development server on http://localhost:3000 (also on the network)
npm run build    # production build, as Vercel runs it
npm run start    # serve that build
npm run sync     # refresh projects from GitHub (needs gh, logged in)
npm run lint
```

### Preview from your Mac while the dev server runs on this machine

1. On this machine: `cd ~/Desktop/proj/my-resume && npm run dev`
   (the script runs `next dev -H 0.0.0.0`, so it listens on the network, not only localhost).
2. On the Mac, on the same Wi-Fi, open **http://192.168.0.67:3000**
3. If it doesn't load: check that this machine's firewall allows port 3000
   (for example `sudo ufw allow 3000/tcp` if ufw is active). If the IP has changed,
   find it with `hostname -I`, and also update `allowedDevOrigins` in `next.config.ts`.

Once the repo is connected to Vercel again (see "Publishing"), every branch push also
gets a **preview URL** that you can open from any device.

## What I verified

- `npm run lint`: clean. `npm run build`: succeeds, 30 static routes.
- Every progress commit was built on its own before pushing.
- Scripted browser checks (Playwright, headless Chromium), all passing:
  - Intro plays on the first visit only, the headline is in the HTML underneath, and
    the flag is cleared after about 1.7s.
  - Reduced motion: no intro, no 3D, strip not sliding, nothing hidden.
  - Theme: follows the system setting, the toggle is 44px with a label, and the
    choice persists across reloads.
  - Cursor push: the pill moved before the cursor touched it, a neighbour moved too,
    and it settled back home after the cursor left.
  - Strip pauses on hover, resumes after.
  - A tap sends a ripple on a phone viewport, with no horizontal scrolling at 390px.
  - All pages return 200, an unknown project returns 404, and every link and button
    is at least 44px tall.
  - No email, phone, `mailto:` or `tel:` anywhere in the home page HTML, and Fiverr
    is hidden.
  - Contact form (built with a test endpoint, with the network mocked): empty
    fields, a bad email, a server error, success, and the honeypot all behave as
    intended. Values are kept after a failure.
- Contrast (WCAG): every text colour on every background it appears on passes AA
  (4.5:1) in both themes and all bands. The tightest is the deep green accent on the
  light alt background, at 4.66.
- Visual check by screenshots: desktop (1440px) and phone (390px), both themes,
  plus the contact, project and legal pages.
- **Lighthouse** (local production build): desktop 100 / 100 / 100 / 100. Mobile
  performance 97, accessibility 100, best practices 100, SEO 100. On simulated slow 4G
  the mobile LCP is 2.5s, right at the "good" limit. The LCP element is the hero pitch
  text, and the delay comes from loading CSS and fonts, not from the intro or 3D.

Not verified: real devices (iPhone and Mac Safari), and a build on Vercel's own servers.
Vercel is not connected (see the note at the top). The local production build is
the same `next build` Vercel runs.

## Every decision I made for you

**Process**
1. **Pushing.** `claude-code-prompt.txt` says "do not push" and "do not deploy", but
   your chat message asked me to push progress in stages. I followed the chat
   message, but pushed to a **separate branch**, not straight to `main`. That way nothing reaches production until you merge. I did not deploy
   anything, and I could not have: Vercel needs your login.
2. Added `vercel.json` with `"framework": "nextjs"`. Your Vercel project was created
   for a static HTML page, and this guarantees it builds as Next.js without
   touching dashboard settings.
3. Kept React 19.2 and TypeScript 5, which `create-next-app` installs with Next 16.3,
   rather than the very newest majors.

**Content**

4. Experience card summaries are the wording from the design reference, which
   condenses your CV bullets. The full CV bullets are under "Highlights" on each card.
5. Fixed, as instructed: "Werking Student" → "Working Student", "Acheived" →
   "Achieved". Also fixed, not explicitly requested: "a event-driven" → "an
   event-driven"; the certification line "Problem - Solving" is shown as the name
   "Problem Solving"; "Google Coding Jam" → "Google Code Jam".
6. Display names "InfoTech" (full "InfoTech Private Limited" kept in the data as
   `legalName`) and the Master's school as "Friedrich-Alexander-Universität
   Erlangen-Nürnberg", both as in the design reference.
7. The Master's end date shows "present" (still studying; the CV's April 2026 was the
   planned end). Languages: English C1, German A2.
8. The skills cloud uses all 20 skills from the PDF. The three pill sizes (bigger =
   more central) are my judgement. Adjust `size` (1–3) in `profile.json`.
9. Footer text says "Projects are pulled from GitHub" instead of the reference's
   "update automatically", because they only update when `npm run sync` is run and
   committed.
10. Added a small "Companies I've worked with" label above the strip, a "Show all N
    projects" button when a tab has more than 6, and an "All repositories on GitHub"
    link.

**Projects**

11. Language → tab mapping: replaced on 2026-10-06 by the full language-breakdown rules
    in README.md ("How projects are grouped into tabs"). The current result is in
    `SYNC-REPORT.md`.
12. Card titles are the repo names with dashes turned into spaces (for example
    "Advanced Account Management System"). Override any title in `overrides.json`.
13. No project screenshots exist, so cards have no image area (the reference's grey
    placeholder would look unfinished). Dropping a file into `public/projects/` adds one.

**Design and tech**

14. Motion (`motion/react`, formerly Framer Motion) for scroll reveals, card hover
    lift and tab transitions. The cursor effect is hand-written (a spring simulation)
    because no library does "push away before touching".
15. The hero background is a canvas dot field (replaced the 3D object and three.js):
    dots move away from the cursor and settle back, taps send a ripple, and it
    sleeps when nothing moves or the hero is off screen.
16. About: the photo is a real background anchored left, so on narrower screens the
    crop pushes you right and away from the text. On phones the photo sits above the
    text.
17. Education and certifications sit in their own section that continues the Skills
    band's background, as in the reference. Certifications and Languages are cards
    beside the two degree cards.
18. The header is sticky on screens at least 900px wide only, because on phones it
    would take too much space. On phones the section links move to a second row.
19. Spacing follows the 8px grid, so a few reference values were rounded (20px gaps →
    24px, 36px card padding → 40px).
20. A soft fade mask at both edges of the company strip, so logos slide in instead of
    being cut off. It's functional, not decorative.
21. Typographic apostrophes in headings (Where I’ve worked).
22. Added a 404 page, a "Skip to content" link for keyboard users, `sitemap.xml` and
    `robots.txt`.

## Open items

All open items that need your input are listed in `TODO.md`. Nothing on the site
shows a TODO marker any more.

## Things you should know

- **The CV PDF itself contains your phone number and email.** The site never shows
  them, but anyone who downloads the CV sees them. That is normal for a CV, but you
  should know. The PDF also still contains "Werking Student" and "Acheived". I can only
  fix the website text, not the PDF.
- **Impressum vs. "no email".** A German Impressum (§ 5 DDG) generally requires a fast,
  direct way to contact you, which is usually an email address. If the site counts as
  business-like (job seeking can be borderline), you may legally need one there. Please
  decide this yourself or check it; I did not add one.
- **Python tab (updated 2026-10-06).** Your fork `made-project-ws2024` has 43 commits of
  your own, so under the fork rule it is now shown, with a "Fork" label, and fills the
  Python tab.
- **Repo choices are yours.** All 21 public non-fork repos are shown, including the
  old static `my-resume`, `my-tralive-netlifyapp` and `keyLogger`. A recruiter may read
  a repo named "keyLogger" the wrong way out of context. Hide anything with
  `{ "hide": true }` in `overrides.json`.
- The old 72 KB `resume.pdf` at the repo root was replaced by your new CV at
  `public/files/resume.pdf`, so the download URL is now `/files/resume.pdf`.
- The favicon uses the provided artwork exactly. Its strokes are thin, so at 16px it
  is quite faint in browser tabs. A slightly thicker stroke would read better if you
  want to adjust the artwork.
- `resume-site-kit.zip` is still in the folder but ignored by git. Everything in it
  has been copied into `public/` and `design-reference/`.

## What failed or was skipped

- Nothing in the build failed. `npm audit` reports 5 "high" warnings, all inside dev
  tooling (ESLint), not in code that ships to visitors. I did not run
  `npm audit fix --force`, because it would downgrade or break packages.
- three.js and React Three Fiber were removed together with the 3D object.
  It comes from inside the library.

## The contact form

Connected through Web3Forms since 2026-10-06. The public access key is in
`src/data/profile.json` (`contactAccessKey`); set `NEXT_PUBLIC_WEB3FORMS_KEY` in Vercel
only to override it. Messages arrive at the email address registered with that key,
with the visitor's address as reply-to. Send yourself one test message from the live
site to confirm delivery.

## Publishing (the steps left for you)

1. **Open and merge a pull request** from `redesign/nextjs-site` into `main`. Your
   GitHub token is not allowed to create pull requests, so I could not open it. Use
   https://github.com/firehas123/my-resume/compare/main...redesign/nextjs-site?expand=1
   then "Create pull request" → "Merge". Merging updates `main`. It does not deploy anything
   by itself while Vercel is disconnected.
2. **Connect the repo to Vercel** (about 2 minutes):
   - Go to https://vercel.com/new and sign in with GitHub.
   - Under "Import Git Repository", choose `firehas123/my-resume` → **Import**.
     If it isn't listed, use "Adjust GitHub App Permissions" to give Vercel access.
   - Framework preset: Next.js is detected automatically (`vercel.json` pins it).
     Leave the build settings at their defaults.
   - Click **Deploy**. When it finishes you get a `*.vercel.app` address. Open it on
     your phone and your Mac.
   - If you previously had a custom domain, add it under Settings → Domains.
3. From then on, every push to `main` deploys to production automatically, and other
   branches get preview URLs.

Alternative without the dashboard: `npx vercel login` and then `npx vercel --prod` in
this folder (asks a few setup questions the first time).

If anything looks wrong after merging, revert the merge commit on GitHub. The old
single-page site comes back on the next deploy.

## Update 2026-10-06: analytics, visit counter and /stats

- Vercel Web Analytics and Speed Insights in the root layout (production only).
- Company logos now get a gentle cursor push while the strip keeps rolling.
- Own visit counter (Upstash Redis), `/stats` page, JSON/CSV export,
  `npm run stats:backup` / `stats:restore`, updated `/datenschutz`.
  Details and the dashboard steps: README.md, "Visitor statistics".
- Still to do in Vercel: enable Web Analytics and Speed Insights, create and connect the
  Upstash Redis database, redeploy. The legal bases are now on `/datenschutz`; a final review of that page
  is listed in `TODO.md`.

## Update 2026-10-06: content, contact form and motion

- No visible TODOs; open items live in `TODO.md`.
- Contact form via Web3Forms with validation, sending state, check-mark success and a
  LinkedIn fallback on failure.
- Project summaries, overviews and images from each README; generated tiles otherwise.
  Tabs need a mainstream language or at least two projects, else "Other".
- Motion: shared timing tokens, page transitions with shared elements, headline
  reveals, band blends, hero ease-back, parallax, timeline, skill pop-in, letter
  reveal, reading progress, active section link, hero dot field, sliding tabs, card
  tilt, magnetic buttons, pressed buttons, growing underlines, theme circle, intro
  logo travel, /stats entrance. Reduced motion turns it off; phones keep reveals and
  page transitions only.
- Experience durations and "Show details", hero status line, header Contact link,
  footer "Back to top" and last-updated date, share images per page, theme-color.

## Update 2026-10-07

- Impressum with postal address; privacy page reviewed and extended (hCaptcha, address,
  § 25 TDDDG, US transfers).
- Contact form requires an hCaptcha check.
- CV PDF is generated from `profile.json` (`npm run cv`): one page, no phone number or
  email, typos fixed; experience bullets tidied for grammar and tense.
- Project data re-synced; summaries for repos without one; MHC-Solutions hidden;
  my-resume demo link fixed.

### Closed from TODO.md on 2026-10-07

- Contact form delivery tested on the live site: Web3Forms accepted and forwarded a
  test message.
- Vercel Web Analytics and Speed Insights are enabled (both scripts are served on the
  live site).
- Test coverage figure: none exists (the old CV had none either); the sentence stays
  true without a number. Add one in `profile.json` and run `npm run cv` if it turns up.
- Impressum: the contact form is offered instead of an email address, by the owner's
  choice. German law (§ 5 DDG) usually expects a direct electronic contact such as an
  email address; adding one is a one-line change in `src/app/impressum/page.tsx`.
- InfoTech logo: the official site still shows the current file (see
  `public/logos/SOURCES.md`).
- MHC-Solutions stays hidden until it has real content (`"hide": true` in
  `src/data/overrides.json`).
- hCaptcha enabled in the Web3Forms dashboard. Tested on the live site: a fake captcha
  answer is rejected ("Could not validate hCaptcha"), but a submission with no captcha
  field at all is still accepted. That is Web3Forms' behaviour on the free plan (its
  docs rely on the page to require the check, which this site does). Closing that gap
  would need a server-side check with an hCaptcha secret key, which the shared
  free-plan site key does not provide.

## Redesign v2 (19 Dec 2026, branch `redesign-v2`)

Waiting for Hassan's approval in the Design Review site (Now vs Proposed). Approval there
= merge to main and deploy.

- Look: MHC design language v2 (warm paper and ink, slate accent, Fraunces headings with
  an italic second line, Geist text, Geist Mono overlines). Bands are warm ink and warm
  paper instead of black and grey.
- Hero: a "Currently" line: "Open to work from 6 Jan 2027, anywhere in the EU"
  (`availability` in profile.json). The status pill still shows the job and the M.Sc.
- New "Live work" section (nav "Apps"): Horizon, MHC Tools, Universe Zoom, Stars Tonight,
  Steuerklar, Zusteht with screenshot, one line, stack and live link. Problem Radar, Job
  hunter and Markets Lab are private: described, never linked. Facts only; no numbers
  or reviews invented.
- Print: a print stylesheet (black on white, no header, buttons, photos or skill cloud;
  cards in two columns). The CV PDFs stay the polished one-page version.
- CVs: the job title line now ends with the availability; a "Live projects" line of
  linked app names sits under the contact line (all 8 one-page CVs still fit one page;
  section spacing was tightened by 1pt and certifications are one line each). The two
  focused English CVs get a "Live projects" section (2 pages each).
- Not done: translations of the new texts beyond en/de (see TODO.md).

## AI-built projects (24 Dec 2026)

- New page `/ai-projects` (nav "AI-built", all 8 languages): 19 public live sites with
  screenshot, one line, stack and live link; 7 private tools described without links
  (news map, Markets Lab, Problem Radar, Studio, Hub, Grafana monitoring, Job hunter).
  Wording: designed, specified, reviewed and operated by Hassan; code written with AI
  coding agents (Claude Code) on his home server. Never "hand-written".
- Interactive architecture diagram (tap or keyboard): phone, task inbox, watcher, Claude
  Code, live apps, Hub, monitoring, collectors, AI gateway, GPU PC, private network. No
  hostnames, IPs, ports or internal URLs.
- Numbers, counted on 24 Dec 2026: 19 public sites (each answered that day), 349 inbox
  tasks since 30 Oct 2026, 212 automated test files in the public sites' repos, 7 private
  tools.
- The home page "Live work" section is now a teaser (six featured sites) linking to the
  new page.
- Every shown project has a "how it is built" diagram (cards and project pages), based
  on its code.
- Left out: Steady (private health tracker, personal health data).


## CVs show the current work (25 Dec 2026)

- Both English CVs (`cv-industry-en.pdf`, `cv-university-en.pdf`) start with a "Current
  work" entry: AI-assisted engineering platform (personal, since Nov 2026), worded as
  Hassan gave it in the chat (he designs, specifies, reviews and operates; AI coding agents
  write the code; 20+ apps live). The only AI-built app listed is MHC Tools (200+ format
  pairs, end-to-end encrypted transfer tested with a 21 GB file: facts from Hassan).
  The "Live projects" section with six apps is gone from these two CVs.
- Industry CV: one page. Trimmed: bullets per job (Zertificon 3 of 4, Careem 2 of 4,
  i2c 2 of 6, InfoTech none), the "my-resume" project (the site is AI-built), project
  titles and language lists (the summary and the link stay), skill groups merged,
  certifications in one short line, the stack chips.
- University CV: two pages (it keeps all five hand-built projects and the course list);
  "This resume website" left out for the same reason.
- Both: text 10 pt or larger, no letter-spaced headings (pdftotext read them as
  "E D U C A T I O N"), city on the title line.
- The CV profile line (all 8 languages) now ends with the platform in half a sentence.
- Check: the eight one-page language CVs still list the six featured apps; not changed.
