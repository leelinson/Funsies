# Pathway

Course and degree planning for University of Toronto and New York University students. Runs entirely in the browser on made-up sample data. Not affiliated with either university.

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
| `npm run preview:page` | Builds the whole app into `dist/index.html`, which opens without a server |

See `CLAUDE.md` for how the code is organised and how screens connect.

## Known limits

- All courses, instructors, times and rules are invented. No permission for real data yet.
- Plans are kept in one browser. There are no accounts or sync.
- Calendar export does not skip holidays or reading week.
- Walking times between buildings are invented along with the buildings.
