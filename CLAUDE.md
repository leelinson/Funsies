# Pathway

Helps UofT, NYU and Purdue students go from a requirement they still need to an eligible course, a professor, a section, a timetable and an updated degree plan without opening another tab. It has to look and feel like a professionally funded consumer product (Linear, Notion Calendar, Airbnb and Stripe are the bar), never like a dashboard template or a student portal.

Client only: no backend. State lives in localStorage. `Login.tsx` stands before every screen except the home page: an email names a plan in this browser and proves nothing, so never ask for a password or call it secure until there is a server. Course data is real, read from official public pages with a source link and date on each record. Only the sample student is invented, and says so.

## Run

`npm install`, `npm run dev`, `npm test`, `npm run typecheck`, `npm run e2e` (set `CH` to a Chromium path if Playwright's own is missing), `npm run preview:page` (one HTML file in `dist/`, which also runs in a sandbox without downloads or localStorage).

## Map

- `src/domain/`: pure logic. `types.ts` is the model, `context.ts` the `Context` that connected functions take, `edit.ts` every change to a plan, `audit.ts` requirements, `roadmap.ts` multi-term issues and projection, `discover.ts` search and reasons, `ratings.ts` the link to Rate My Professors, `timetable.ts` conflicts and generation, `schedule.ts` reads class times a student pastes or uploads.
- `src/data/`: one file per university with its requirements, terms and sample student. The `*-courses.json` and `*-programs.json` files are written by `scripts/import-data.mjs` (`import-programs.mjs` reads requirements, `import-purdue.mjs` writes Purdue): never edit them by hand. `purdue-programs.ts` is written by hand from the science degree guides. `supplied.json` is written by `scripts/import-supplied.mjs` from a catalog a member of the project supplied: NYU class times for courses no official page covers (`Section.supplied`), and program names of schools in `Degree.listed`. An official record always wins over it. Listed schools have programs, courses and times but no checked rules, so never claim progress there, and a course from one is "Another school" to everyone else. Students can also bring their own times (`Profile.own`). A program with `partial` has credits that are not checked, so never claim progress on it.
- `src/ui/store.tsx`: saved state, URL route and toasts. `kit.tsx`: building blocks. `parts.tsx`: course pieces shared between screens (`AddCourse`, `SaveCourse`, `SectionPicker`, `RatingsLink`, `Face`), `CourseTile.tsx`: a course as a row (`CourseRow`, the default) or as a tile whose cover draws its week, `SectionOptions.tsx`: sections being tried before anything is planned, `Wall.tsx`: the whole degree as blocks, `ProgramPicker.tsx`: program search. `Week.tsx`: the calendar. `App.tsx`: sidebar, top bar, phone dock, palette, panels. `app.css`: tokens and shared classes.
- One screen per file, with its own `<Screen>.css` imported by it.

## How screens connect

- Read with `useUni()`; pass its `ctx` to domain functions. Never keep a copy of plan data in component state.
- Change with `change(edit, 'What happened')` using `domain/edit.ts`. The toast adds the effect on the degree and Undo by itself.
- `go({...})` merges into the URL: `go({ course })` and `go({ prof })` open side panels over any screen, `go({ compare: 'courses:A,B' })` or `'profs:a,b'` opens a comparison. Closing passes `true` as the second argument so Back doesn't reopen it. `open(view, { tab, f })` starts a screen clean.
- An outstanding requirement always leads to `open('explore', { f: encode({ ...NO_FILTERS, req: line.key }) })`.
- Choosing a section always goes through `SectionPicker` or `swapSection`. Trying one goes through `SectionOptions` and `consider`: the screen holds the ids, draws them dashed, drops them on cancel or when the list, term or school changes, and adds them with one `change`. A part that must go with a class is named as such.
- Main navigation uses `visit(view)`, which returns to the filters and scroll the student left. `open` always starts clean.
- `Fit.ok` is false for rushed walks and unknown times too. Use `clashes(fit)` for real conflicts and `explain` for the words.

## Rules

- Explore is requirement, course and week side by side: choosing one never hides the others, and the week's width can be dragged.
- Tabs and few words, by decision. A screen shows one thing at a time and the rest waits behind `Tabs` (with a `Count` when something waits). Phones first: no screen should need long scrolling to reach its second purpose.
- Cut every sentence that a label, an icon or a colour already says. No intros, hints or subtitles. A course row has its credits, number of sections, one requirement and one status. Descriptions belong in the course panel.
- A course with neither `prereq` nor `noPrereq` has unread prerequisites, so never say it has none or that a student can take it. `restriction` (who may register) is separate. `scripts/audit-prereqs.mjs` lists every course's state.
- Purdue is the West Lafayette campus only. Indianapolis has its own sections and is not loaded. Its colleges share courses, so none counts as another school's.
- Unknown is shown as unknown. Never say registered or enrolled. Graduation dates are estimates.
- No professor ratings or reviews, by decision. `RatingsLink` opens a professor's name in Rate My Professors' own search. Never copy their ratings.
- Courses are blocks of colour and everything around them is quiet. `hue(profile, code)` gives a course its subject's colour (`--b` block, `--hs` wash, `--h` text) on every screen. Solid is earned, striped is in progress, outlined is planned, grey is open. Never use these colours for anything that is not a course.
- White surfaces on `--ground`, neutral greys, one midnight blue accent for action and selection at every university. A school's own colours appear only on its crest (`--school`). Courses are compact rows (`.rows`), with cards as an option in Explore; everything else is flat rows with hairlines (`.list`, `.item`). A small week always shows its hours. Sidebar of 224px, 64px when folded, beside a docked panel or under 1100px. Outfit, headings in weight 500, h1 at 32px in the app (26px on phones), text never under 12px except inside small blocks. No gradients except the in progress stripes, no all-caps labels, no decorative arrows, no big number with a small label tiles.
- Long official wording goes behind `See why`, a tab or a `Fold`, never straight onto a screen.
- Status is an icon plus words, never colour alone. Everything works by keyboard. Targets are 44px on phones. No sideways scrolling at 320px. Light and dark. Respect reduced motion.
- Copy: plain student language, buttons say what happens. Titles are in title case (page titles, section headings, tabs, menu headings and main navigation: "Still Needed", "You Could Finish in Fall 2029"). Buttons, filters, labels, status and sentences stay in sentence case.
- Room before content: a page shows what the student came for and nothing beside it. Facts that are the same for every item, repeated totals and secondary details wait in a menu, tab, `Fold` or panel. Never use the characters U+2014 or U+2015 anywhere.
- Smallest complete code, comments only for a why. Known limits: `shortcut: <limit>, <when to upgrade>`.
- `src/domain` logic needs a test. Each screen has `e2e/<screen>.spec.ts` covering its main journey for every university, plus an axe check and an overflow check at 1440 and 390.
