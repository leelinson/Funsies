# Pathway

Course and degree planning for University of Toronto and New York University students. Runs entirely in the browser on public course data from both universities, with source links and dates. Not affiliated with either university.

## Run it

Needs Node 22 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
```

| Command | What it does |
|---------|--------------|
| `npm test` | Rule, solver and data tests |
| `npm run e2e` | Browser and accessibility tests (first run `npx playwright install chromium`, or set `CH` to a Chromium path) |
| `npm run typecheck` | Type check |
| `node scripts/import-supplied.mjs <catalog.docx>` | Reads the supplied 2027 catalog into `src/data/supplied.json`. Run it before the next one |
| `node scripts/import-data.mjs <folder>` | Reads the official pages again into `src/data/*.json`, keeping a copy in the folder |
| `npm run preview:page` | Builds the whole app into `dist/index.html`, which opens without a server |

See `CLAUDE.md` for how the code is organised and how screens connect.

## Known limits

- Course facts come from official public pages and stay the property of the universities, which hold the copyright. Neither has given permission, so ask them before publishing this widely. Only the opening of each description is kept, with a link to the rest.
- UofT covers every Arts & Science and Rotman Commerce program in the calendar (404), NYU every College of Arts and Science and Stern program in the bulletins (193). Requirements were read by `scripts/import-programs.mjs`; about half have every credit turned into a check, and the rest say which part is official wording only.
- NYU class times for Spring 2027 cover 3,276 more courses across every New York school and Abu Dhabi, from a list a member of the project supplied (`src/data/supplied.json`). It was compiled from NYU's class search, not read from an official page by this project. Of the 119 undergraduate sections that also have an official page, 118 matched. Computer science, journalism, seven undergraduate Stern courses and 149 graduate Stern courses use the official pages instead. The list has no professors, rooms or seats, and lectures, recitations and labs are told apart by their shape.
- Other schools (UofT Mississauga, Scarborough, Engineering, Tisch, Tandon and so on) have programs, courses and class times, but their degree rules are not checked. UofT's come from the official timetable.
- Seats and times are as read on the date shown, not live. Prerequisites the importer could not read keep their official wording and ask the student to check.
- Requirements were written by hand from the official pages. Only Degree Explorer or Albert can confirm a degree.
- Plans are kept in one browser. There are no accounts or sync.
- Calendar export does not skip holidays or reading week.
- Walking times between buildings are unknown.
