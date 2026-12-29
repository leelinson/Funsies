import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { universities } from '../src/data'
import { sections } from '../src/data/sections'
import { audit, helps, matches } from '../src/domain/audit'
import { parseHistory } from '../src/domain/history'
import { eligibility, evaluate } from '../src/domain/rules'
import { clash, components, sets } from '../src/domain/timetable'
import { TAGS, type Course, type Match, type ProgramKind, type Rule } from '../src/domain/types'

const flat = (r: Rule): Rule[] => [r, ...('all' in r ? r.all : 'any' in r ? r.any : 'of' in r ? r.of : []).flatMap(flat)]
const unique = (list: string[]) => expect(list.filter((x, i) => list.indexOf(x) !== i)).toEqual([])
/** Every value must be in the list. Shows only the ones that are not. */
const within = (list: string[], values: string[]) => expect(values.filter((v) => !list.includes(v))).toEqual([])
const ISO = /^20\d\d-[01]\d-[0-3]\d$/

it('reads the section notation and rejects typos', () => {
  const [a, b] = sections('t', 'AB 1 | 2027-01-01..2027-02-01\nLEC 001 | MR 9:30-10:45, F 13:00-14:00 odd | kim | @sable\nLAB 002 | tba | | full; with LEC 001/LEC 003')
  expect(a).toEqual({
    id: 'AB1-t-LEC001', course: 'AB 1', term: 't', comp: 'LEC', code: 'LEC 001', officialId: 'LEC 001', instructor: 'kim',
    status: 'open', from: '2027-01-01', to: '2027-02-01', place: 'sable',
    meetings: [{ day: 1, start: 570, end: 645 }, { day: 4, start: 570, end: 645 }, { day: 5, start: 780, end: 840, weeks: 'odd' }],
  })
  expect(b).toMatchObject({ meetings: 'tba', status: 'full', links: ['LEC 001', 'LEC 003'] })
  expect(b).not.toHaveProperty('place')
  expect(() => sections('t', 'AB 1\nLEC 001 | X 9:00-10:00')).toThrow()
  expect(() => sections('t', 'AB 1\nLEC 001 | M 9:00-10:00 | | ful')).toThrow()
})

it('has no em dash in any data file', () => {
  for (const file of readdirSync('src/data')) expect(readFileSync(`src/data/${file}`, 'utf8'), file).not.toMatch(/[\u2014\u2015]/)
})

describe.each(universities)('$short data', (uni) => {
  const codes = uni.courses.map((c) => c.code)
  const degreeIds = uni.degrees?.map((d) => d.id) ?? []
  const requirements = [...(uni.degrees ?? []), ...uni.programs].flatMap((p) => p.requirements.map((req) => ({ req, owner: p.id })))
  const rules = uni.courses.flatMap((c) => (c.prereq ? flat(c.prereq) : []))
  const published = uni.terms.filter((t) => t.published)
  const [first] = uni.terms
  const offered = (c: Course) => uni.terms.some((t) => c.seasons.includes(t.season))
  /** Credits a student could earn, taking only one of any courses that exclude each other. */
  const reach = (match: Match) => {
    const taken: Course[] = []
    for (const c of uni.courses.filter((c) => offered(c) && matches(match, c)))
      if (!taken.some((t) => t.exclusions?.includes(c.code) || c.exclusions?.includes(t.code))) taken.push(c)
    return taken.reduce((t, c) => t + c.credits, 0)
  }

  it('has unique ids and codes', () => {
    for (const list of [uni.courses.map((c) => ({ id: c.code })), uni.sections, uni.instructors, uni.programs, uni.degrees, uni.terms, uni.places, uni.reviews])
      unique(list.map((x) => x.id))
    unique(uni.instructors.map((i) => i.name))
    for (const p of [...uni.degrees, ...uni.programs]) unique(p.requirements.map((r) => r.id))
    for (const t of uni.terms) if (uni.id === 'nyu') unique(uni.sections.filter((s) => s.term === t.id).map((s) => s.officialId))
  })

  it('describes every course', () => {
    within(degreeIds, uni.courses.flatMap((c) => [c.school, ...(c.reserved?.schools ?? [])]))
    for (const c of uni.courses) {
      for (const text of [c.title, c.about, c.official, c.dept]) expect(text, c.code).toBeTruthy()
      expect(c.credits, c.code).toBeGreaterThan(0)
      expect(c.seasons.length, c.code).toBeGreaterThan(0)
      if (!c.syllabus) continue
      expect(c.syllabus.parts.reduce((t, p) => t + p.weight, 0), c.code).toBe(100)
      expect(c.syllabus.hours[0], c.code).toBeLessThanOrEqual(c.syllabus.hours[1])
    }
  })

  it('resolves prerequisites and exclusions', () => {
    for (const r of rules) {
      if ('of' in r) expect(r.of.length).toBeGreaterThanOrEqual(r.n)
      if (!('course' in r)) continue
      within(codes, [r.course])
      // A minimum the grade scale can't read would never be checked.
      if (r.min) expect(evaluate(uni, r, { attempts: [{ code: r.course, status: 'done', grade: uni.letters?.at(-1) ?? '100' }], complete: true, plan: [] }, first.id).truth).toBe('met')
    }
    for (const c of uni.courses) {
      within(codes, c.exclusions ?? [])
      expect(c.exclusions ?? [], c.code).not.toContain(c.code)
      expect((c.prereq ? flat(c.prereq) : []).some((r) => 'course' in r && r.course === c.code), c.code).toBe(false)
    }
  })

  it('keeps terms in date order and publishes only terms with sections', () => {
    uni.terms.forEach((t, i) => {
      expect(t.start < t.end && ISO.test(t.start) && ISO.test(t.end), t.id).toBe(true)
      if (i) expect(uni.terms[i - 1].end < t.start, t.id).toBe(true)
      expect(uni.sections.some((s) => s.term === t.id), t.id).toBe(t.published)
    })
    expect(first.published).toBe(true)
  })

  it('resolves every section reference', () => {
    within(codes, uni.sections.map((s) => s.course))
    within(published.map((t) => t.id), uni.sections.map((s) => s.term))
    within(uni.instructors.map((i) => i.id), uni.sections.flatMap((s) => s.instructor ?? []))
    within(uni.places.map((p) => p.id), uni.sections.flatMap((s) => s.place ?? []))
    for (const s of uni.sections) {
      expect(uni.courses.find((c) => c.code === s.course)?.seasons, s.id).toContain(uni.terms.find((t) => t.id === s.term)?.season)
      if (s.meetings === 'async') expect(s.place, s.id).toBeUndefined()
      for (const l of s.links ?? []) expect(uni.sections.some((o) => o.course === s.course && o.term === s.term && o.code === l && o.comp !== s.comp), `${s.id} ${l}`).toBe(true)
    }
  })

  it('has sane meeting times and nobody teaching two classes at once', () => {
    for (const s of uni.sections)
      for (const m of Array.isArray(s.meetings) ? s.meetings : []) {
        expect(m.start, s.id).toBeGreaterThanOrEqual(480)
        expect(m.end, s.id).toBeLessThanOrEqual(1320)
        expect(m.end - m.start, s.id).toBeGreaterThanOrEqual(45)
        expect(m.end - m.start, s.id).toBeLessThanOrEqual(240)
      }
    const double = uni.sections.flatMap((a, i) => uni.sections.slice(i + 1)
      .filter((b) => a.instructor && a.instructor === b.instructor && clash(a, b, uni.terms)).map((b) => `${a.id} ${b.id}`))
    expect(double).toEqual([])
  })

  it('offers a valid section set for every course it lists', () => {
    for (const t of published)
      for (const c of uni.courses)
        if (components(uni, c.code, t.id).length)
          expect(sets(uni, c.code, t.id, (s) => s.status !== 'cancelled').next().done, `${c.code} ${t.id}`).toBe(false)
  })

  it('has a walking time for every pair of areas', () => {
    const areas = [...new Set(uni.places.map((p) => p.area))].sort()
    const pairs = areas.flatMap((a, i) => areas.slice(i + 1).map((b) => `${a}|${b}`))
    expect(Object.keys(uni.walk).sort()).toEqual(pairs.sort())
    for (const minutes of [uni.walkWithin, ...Object.values(uni.walk)]) expect(minutes).toBeGreaterThan(0)
  })

  it('has requirements that point at real courses and can be met', () => {
    for (const { req, owner } of requirements) {
      expect(req.text, `${owner} ${req.id}`).toMatch(/^Sample rule: /)
      if (req.kind === 'spread') for (const g of req.groups) expect(uni.courses.filter((c) => c.group === g && offered(c)).reduce((t, c) => t + c.credits, 0), g).toBeGreaterThanOrEqual(req.each)
      if (req.kind !== 'credits') continue
      within(codes, req.match.codes ?? [])
      within(uni.courses.map((c) => c.dept), req.match.dept ? [req.match.dept] : [])
      within(degreeIds, req.match.school ? [req.match.school] : [])
      expect(reach(req.match), `${owner} ${req.id}`).toBeGreaterThanOrEqual(req.need)
    }
  })

  it('has every kind of program its combinations ask for', () => {
    for (const p of uni.programs) within(degreeIds, p.schools)
    for (const d of uni.degrees) {
      expect(d.combinations.length, d.id).toBeGreaterThan(0)
      for (const { label, kinds } of d.combinations)
        for (const [kind, n] of Object.entries(kinds) as [ProgramKind, number][])
          expect(uni.programs.filter((p) => p.kind === kind && p.schools.includes(d.id)).length, `${d.id} ${label}`).toBeGreaterThanOrEqual(n)
    }
  })

  it('has teaching history and demo reviews that agree', () => {
    within(codes, uni.instructors.flatMap((i) => Object.keys(i.taught)))
    within([...TAGS], uni.reviews.flatMap((r) => r.tags))
    for (const r of uni.reviews) {
      expect(uni.instructors.find((i) => i.id === r.instructor)?.taught[r.course] ?? [], `${r.id} ${r.instructor} ${r.course}`).toContain(r.term)
      expect(r.source).toBe('demo')
      expect(r.date, r.id).toMatch(ISO)
      expect(r.date <= uni.dataAsOf, r.id).toBe(true)
      for (const n of [r.overall, r.difficulty, r.clarity ?? 1, r.organization ?? 1, r.fairness ?? 1]) expect([1, 2, 3, 4, 5], r.id).toContain(n)
      expect(r.hours ?? 1, r.id).toBeGreaterThan(0)
    }
  })

  it('covers the awkward cases', () => {
    const { sections: all } = uni
    for (const kind of ['tba', 'async']) expect(all.some((s) => s.meetings === kind), kind).toBe(true)
    for (const status of ['full', 'cancelled']) expect(all.some((s) => s.status === status), status).toBe(true)
    expect(uni.courses.some((c) => c.permission) && uni.courses.some((c) => c.reserved)).toBe(true)
    for (const key of ['manual', 'of', 'min']) expect(rules.some((r) => key in r), key).toBe(true)
    expect(requirements.some((r) => r.req.kind === 'manual')).toBe(true)
    const choice = uni.courses.filter((c) => new Set(all.filter((s) => s.course === c.code && s.term === first.id).flatMap((s) => s.instructor ?? [])).size > 1)
    expect(choice.length).toBeGreaterThanOrEqual(3)
    const counts = uni.instructors.map((i) => uni.reviews.filter((r) => r.instructor === i.id).length)
    expect(Math.min(...counts)).toBe(0)
    expect(Math.max(...counts)).toBeGreaterThanOrEqual(10)
  })

  it('has a sample student with valid history and real choices left', () => {
    const { sample } = uni
    const degree = uni.degrees.find((d) => d.id === sample.degree)!
    const programs = sample.programs.map((id) => uni.programs.find((p) => p.id === id)!)
    for (const p of programs) expect(p.schools).toContain(degree.id)
    within(codes, [...sample.saved, ...sample.attempts.map((a) => a.code)])

    const parsed = parseHistory(uni, sample.paste)
    expect(parsed.filter((a) => a.issue)).toEqual([])
    const record = (list: typeof sample.attempts) => list.map((a) => `${a.code} ${a.grade ?? ''} ${a.status}`).sort()
    expect(record(parsed)).toEqual(record(sample.attempts))

    const result = audit(uni, degree, programs, sample.attempts, [])
    expect(result.ignored).toEqual([])
    const open = result.lines.filter((l) => l.status === 'outstanding')
    expect(open.length).toBeGreaterThanOrEqual(3)
    within(result.lines.map((l) => l.status), ['completed', 'outstanding', 'needs verification'])
    const useful = uni.courses.filter((c) => components(uni, c.code, first.id).length && open.some((l) => helps(l, c))
      && eligibility(uni, c, { attempts: sample.attempts, complete: true, plan: [], degree: degree.id }, first.id).status === 'eligible')
    expect(useful.length).toBeGreaterThanOrEqual(12)
    within(useful.map((c) => c.code), sample.saved)
  })
})
