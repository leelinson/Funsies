import type { Attempt, University } from './types'

export type Parsed = Attempt & { line: string; issue?: string }

// Separators may sit anywhere in a code except inside a number, so a grade never completes a longer code.
const pattern = (code: string) => (code.match(/\d+|[A-Z]/gi) ?? []).join('[^A-Za-z0-9]*')

/** Reads one course per line: a code, then an optional grade or "in progress". Doubtful lines carry an issue. */
export function parseHistory(uni: University, text: string): Parsed[] {
  const codes = uni.courses.map((c) => ({ code: c.code, full: new RegExp(`^${pattern(c.code)}(?![A-Za-z0-9])`, 'i') }))
  const grades = uni.letters ? /(?<![A-Za-z'\u2019])[A-DF][+-]?(?![A-Za-z'\u2019])/gi : /(?<![\d.])\d{1,3}(?![\d.])/g
  return text.split('\n').map((l) => l.trim()).filter(Boolean).map((line): Parsed => {
    // Drop list bullets, and read the typographic minus in a pasted "B\u2212" as a plain one.
    const clean = line.replace(/^[^A-Za-z0-9]+/, '').replace(/[\u2010-\u2015\u2212]/g, '-')
    const known = codes.find((c) => c.full.test(clean))
    const typed = (known ? clean.match(known.full) : clean.match(/^[^\d,;\t]*\d[A-Za-z0-9]*/) ?? clean.match(/^[^,;\t]*/))?.[0] ?? ''
    // "CSC108" is enough when only one catalogue code continues it with a letter, as in "CSC108H1".
    const short = known || !/\d$/.test(typed) ? [] : codes.filter((c) => new RegExp(`^${pattern(typed)}[^A-Za-z0-9]*[A-Z]`, 'i').test(c.code))
    const code = known?.code ?? (short.length === 1 ? short[0].code : typed.trim().replace(/\s+/g, ' ').toUpperCase())
    const rest = clean.slice(typed.length)
    const issue = known || short.length === 1 ? undefined : 'Not among the courses Pathway has'
    if (/\b(in[\s-]*progress|ipr?)\b|\bcurrent(ly)?\W*$/i.test(rest)) return { line, code, status: 'now', issue }
    // Titles can hold a stray letter or number ("Calculus 1"), so the grade is the last candidate.
    const found = [...new Set(rest.match(grades)?.map((g) => g.toUpperCase()))]
    const token = found.at(-1)
    const grade = token && (uni.letters ? uni.letters.includes(token) : Number(token) <= 100) ? token : undefined
    // A finished course without a grade counts as passed, so a withdrawal must not slip by quietly.
    const lost = !grade && /(?:^|\s)(w|wdr|lwd|ncr|nc|f|fz|fail(ed)?|withdr\w+|inc?)\W*$/i.test(rest)
    const doubt = lost ? 'Looks failed or withdrawn. Remove it if you earned no credit' : !token ? 'No grade found' : !grade ? `${token} is not a grade we recognise` : found.length > 1 ? 'Check the grade' : undefined
    return { line, code, status: 'done', grade, issue: issue ?? doubt }
  })
}
