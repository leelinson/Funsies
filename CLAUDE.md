# Pathway

Helps UofT and NYU students go from a requirement they still need to an eligible course, a professor, a section, a timetable and an updated degree plan without opening another tab. It has to look and feel like a professionally funded consumer product (Linear, Notion Calendar, Airbnb and Stripe are the bar), never like a dashboard template or a student portal.

Client only: no accounts, no backend. State lives in localStorage. Course data is real, read from official public pages with a source link and date on each record. Only the sample student is invented, and says so.

## Run

`npm install`, `npm run dev`, `npm test`, `npm run typecheck`, `npm run e2e` (set `CH` to a Chromium path if Playwright's own is missing), `npm run preview:page` (one HTML file in `dist/`, which also runs in a sandbox without downloads or localStorage).

## Map

- `src/domain/`: pure logic. `types.ts` is the model, `context.ts` the `Context` that connected functions take, `edit.ts` every change to a plan, `audit.ts` requirements, `roadmap.ts` multi-term issues and projection, `discover.ts` search and reasons, `reviews.ts` ratings, `timetable.ts` conflicts and generation.
- `src/data/`: one file per university with its requirements, terms and sample student. The `*-courses.json` files are written by `scripts/import-data.mjs`: never edit them by hand. NYU has no sections (`noSections` says why), so every screen has to work without class times.
- `src/ui/store.tsx`: saved state, URL route and toasts. `kit.tsx`: building blocks. `parts.tsx`: course pieces shared between screens (`AddCourse`, `SaveCourse`, `SectionPicker`, `ProfScore`). `Week.tsx`: the calendar. `App.tsx`: shell, palette, panels. `app.css`: tokens and shared classes.
- One screen per file, with its own `<Screen>.css` imported by it.

## How screens connect

- Read with `useUni()`; pass its `ctx` to domain functions. Never keep a copy of plan data in component state.
- Change with `change(edit, 'What happened')` using `domain/edit.ts`. The toast adds the effect on the degree and Undo by itself.
- `go({...})` merges into the URL: `go({ course })` and `go({ prof })` open side panels over any screen, `go({ compare: 'courses:A,B' })` or `'profs:a,b'` opens a comparison, `go({ review: profId })` the review form. Closing passes `true` as the second argument so Back doesn't reopen it. `open(view, { tab, f })` starts a screen clean.
- An outstanding requirement always leads to `open('explore', { f: encode({ ...NO_FILTERS, req: line.key }) })`.
- Choosing a section always goes through `SectionPicker` or `swapSection`.
- `Fit.ok` is false for rushed walks and unknown times too. Use `clashes(fit)` for real conflicts and `explain` for the words.

## Rules

- Unknown is shown as unknown. Never say registered or enrolled. An average always has its count; missing is "No reviews yet", never 0. Invented reviews carry `<Demo />`. Difficulty is never bad teaching. Graduation dates are estimates.
- Rate My Professors is a link only. No copied ratings, no invented profile address. `RatingsLink` opens their search for a real professor's name. `hasReviews(uni)` is false until reviews are published, and screens then leave out averages and rating filters. A real person never gets a demo review.
- Restrained: white surface, hairlines and flat rows (`.list`, `.item`) before boxes, accent only for action and selection, h1 at 22px in the app, no gradients, no all-caps labels, no decorative arrows, no rows of identical cards, no big number with a small label tiles.
- Status is an icon plus words, never colour alone. Everything works by keyboard. Targets are 44px on phones. No sideways scrolling at 320px. Light and dark. Respect reduced motion.
- Copy: plain student language, sentence case, buttons say what happens. Never use the characters U+2014 or U+2015 anywhere.
- Smallest complete code, comments only for a why. Known limits: `shortcut: <limit>, <when to upgrade>`.
- `src/domain` logic needs a test. Each screen has `e2e/<screen>.spec.ts` covering its main journey for both universities, plus an axe check and an overflow check at 1440 and 390.
