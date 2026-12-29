import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { universities } from '../src/data'
import { audit, helps, matches } from '../src/domain/audit'
import { parseHistory } from '../src/domain/history'
import { eligibility, evaluate } from '../src/domain/rules'
import { suggest } from '../src/domain/discover'
import { components, running, siblings, sets, when } from '../src/domain/timetable'
import { type Course, type Match, type ProgramKind, type Rule } from '../src/domain/types'

import { auditOf, sampleProfile } from '../src/ui/store'

const flat = (r: Rule): Rule[] => [r, ...('all' in r ? r.all : 'any' in r ? r.any : 'of' in r ? r.of : []).flatMap(flat)]
const unique = (list: string[]) => expect(list.filter((x, i) => list.indexOf(x) !== i)).toEqual([])
/** Every value must be in the list. Shows only the ones that are not. */
const within = (list: string[], values: string[]) => expect(values.filter((v) => !list.includes(v))).toEqual([])
const ISO = /^20\d\d-[01]\d-[0-3]\d$/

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
  /** A course whose source names no term may still run. */
  const offered = (c: Course) => !c.seasons.length || uni.terms.some((t) => c.seasons.includes(t.season))
  /** Credits a student could earn, taking only one of any courses that exclude each other. */
  const reach = (match: Match) => {
    const taken: Course[] = []
    for (const c of uni.courses.filter((c) => offered(c) && matches(match, c)))
      if (!taken.some((t) => t.exclusions?.includes(c.code) && c.exclusions?.includes(t.code))) taken.push(c)
    return taken.reduce((t, c) => t + c.credits, 0)
  }

  it('has unique ids and codes', () => {
    for (const list of [uni.courses.map((c) => ({ id: c.code })), uni.sections, uni.instructors, uni.programs, uni.degrees, uni.terms, uni.places])
      unique(list.map((x) => x.id))
    for (const p of [...uni.degrees, ...uni.programs]) unique(p.requirements.map((r) => r.id))
  })

  it('describes every course', () => {
    within(degreeIds, uni.courses.flatMap((c) => [c.school, ...(c.reserved?.schools ?? [])]))
    for (const c of uni.courses) {
      for (const text of [c.title, c.about, c.dept]) expect(text, c.code).toBeTruthy()
      // Zero means unknown or varying, which only Purdue courses and NYU courses brought in for their class times may have.
      if (!c.graduate && uni.id !== 'purdue' && !(uni.id === 'nyu' && c.seasons.includes('spring'))) expect(c.credits, c.code).toBeGreaterThan(0)
      expect(c.url, c.code).toMatch(/^https:\/\/(artsci\.calendar\.utoronto\.ca|ttb\.utoronto\.ca|bulletins\.nyu\.edu|ais\.stern\.nyu\.edu|apps\.mypurdue\.purdue\.edu)\//)
      expect(c.date, c.code).toMatch(ISO)
      // The rest of the text stays on the official page.
      expect(c.about.length, c.code).toBeLessThanOrEqual(300)
      if (!c.syllabus) continue
      expect(c.syllabus.parts.reduce((t, p) => t + p.weight, 0), c.code).toBe(100)
      expect(c.syllabus.hours[0], c.code).toBeLessThanOrEqual(c.syllabus.hours[1])
    }
  })

  it('resolves prerequisites and exclusions', () => {
    for (const r of rules) {
      if ('of' in r) expect(r.of.length).toBeGreaterThanOrEqual(r.n)
      if (!('course' in r)) continue
      // A minimum the grade scale can't read would never be checked.
      if (r.min) expect(evaluate(uni, r, { attempts: [{ code: r.course, status: 'done', grade: uni.letters?.at(-1) ?? '100' }], complete: true, plan: [] }, first.id).truth).toBe('met')
    }
    for (const c of uni.courses) {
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
    within(uni.instructors.map((i) => i.id), uni.sections.flatMap((s) => [s.instructor ?? [], s.also ?? []].flat()))
    within(uni.places.map((p) => p.id), uni.sections.flatMap((s) => s.place ?? []))
    for (const s of uni.sections) {
      expect(uni.courses.find((c) => c.code === s.course)?.seasons, s.id).toContain(uni.terms.find((t) => t.id === s.term)?.season)
      if (s.meetings === 'async') expect(s.place, s.id).toBeUndefined()
      for (const l of s.links ?? []) expect(uni.sections.some((o) => o.course === s.course && o.term === s.term && o.code === l && o.comp !== s.comp), `${s.id} ${l}`).toBe(true)
    }
  })

  it('has sane meeting times and seats', () => {
    for (const s of uni.sections) {
      for (const m of Array.isArray(s.meetings) ? s.meetings : []) {
        // Hospital days start at 7, Purdue flight lessons before dawn, and lab blocks run long.
        expect(m.start, s.id).toBeGreaterThanOrEqual(uni.id === 'purdue' ? 330 : 420)
        expect(m.end, s.id).toBeLessThanOrEqual(1380)
        expect(m.end - m.start, s.id).toBeGreaterThanOrEqual(s.comp === 'TRV' ? 10 : 25)
        expect(m.end - m.start, s.id).toBeLessThanOrEqual(720)
      }
      if (s.status === 'open') expect(s.seats![0], s.id).toBeLessThan(s.seats![1])
      if (s.status === 'full' && s.seats) expect(s.seats![0], s.id).toBeGreaterThanOrEqual(s.seats![1])
    }
  })

  it('leads with lectures and offers a valid set for every course that is not cancelled', () => {
    for (const t of published)
      for (const c of uni.courses) {
        const all = siblings(uni, c.code, t.id)
        const comps = components(uni, c.code, t.id)
        if (comps.includes('LEC')) expect(comps[0], c.code).toBe('LEC')
        // Its lectures and tutorials list one shared evening, so no set is free of overlaps as published.
        if (c.code !== 'MGT223H5' && comps.length && comps.every((k) => all.some((s) => s.comp === k && s.status !== 'cancelled')))
          expect(sets(uni, c.code, t.id, () => true).next().done, `${c.code} ${t.id}`).toBe(false)
      }
  })

  it('has requirements that point at real courses and can be met', () => {
    for (const { req, owner } of requirements) {
      expect(req.text, `${owner} ${req.id}`).toBeTruthy()
      if (req.kind === 'spread') for (const g of req.groups) expect(uni.courses.filter((c) => c.group === g && offered(c)).reduce((t, c) => t + c.credits, 0), g).toBeGreaterThanOrEqual(req.each)
      if (req.kind !== 'credits') continue
      within(codes, req.match.codes ?? [])
      within(uni.courses.map((c) => c.dept), req.match.dept ? [req.match.dept] : [])
      within(degreeIds, req.match.school ? [req.match.school] : [])
      expect(reach(req.match), `${owner} ${req.id}`).toBeGreaterThanOrEqual(req.need)
    }
  }, 20_000)

  it('has every kind of program its combinations ask for', () => {
    for (const p of uni.programs) within(degreeIds, p.schools)
    for (const d of uni.degrees) {
      expect(d.combinations.length > 0, d.id).toBe(!d.listed)
      for (const { label, kinds } of d.combinations)
        for (const [kind, n] of Object.entries(kinds) as [ProgramKind, number][])
          expect(uni.programs.filter((p) => p.kind === kind && p.schools.includes(d.id)).length, `${d.id} ${label}`).toBeGreaterThanOrEqual(n)
    }
  })

  it('has teaching history for real courses', () => {
    within(codes, uni.instructors.flatMap((i) => Object.keys(i.taught)))
    for (const p of uni.programs) expect(p.source?.url, p.id).toMatch(/^https:/)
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
      && ['eligible', 'conditional'].includes(eligibility(uni, c, { attempts: sample.attempts, complete: true, plan: [], degree: degree.id }, first.id).status))
    expect(useful.length).toBeGreaterThanOrEqual(12)
    within(useful.map((c) => c.code), sample.saved)
  })
})

it('lists graduate courses for their times, and never suggests or counts them', () => {
  const nyu = universities[1]
  const plan = [{ code: 'FINC-GB 2302', term: 's27', sections: ['FINC-GB-2302-s27-S1'] }]
  const profile = { ...sampleProfile(nyu), plan }
  const before = auditOf(nyu, { ...profile, plan: [] })!
  expect(auditOf(nyu, profile)!.lines.map((l) => l.planned)).toEqual(before.lines.map((l) => l.planned))
  const ctx = { uni: nyu, profile, term: nyu.terms[0], audit: before }
  expect(suggest(ctx, 40).some((x) => x.course.graduate)).toBe(false)
  expect(running(nyu, profile, 's27').map(when)).toEqual(['Sat 9 AM to 12 PM, Feb 6 to May 1'])
})

it('uses supplied class times only where no official page has any, and says which they are', () => {
  const nyu = universities[1]
  const official = new Set(nyu.sections.filter((s) => !s.supplied).map((s) => s.course))
  const supplied = nyu.sections.filter((s) => s.supplied)
  expect(supplied.length).toBeGreaterThan(8000)
  expect(supplied.filter((s) => official.has(s.course) || /^(CSCI|JOUR)-UA 101$/.test(s.course))).toEqual([])
  expect(universities[0].sections.some((s) => s.supplied)).toBe(false)
})

// Purdue students take courses across colleges, so none of its courses is another school's.
it.each(universities.filter((u) => u.id !== 'purdue'))('never counts a course from an unchecked school toward a checked program at $short, and warns about it', (uni) => {
  const listed = uni.degrees.filter((d) => d.listed).map((d) => d.id)
  const away = new Set(uni.courses.filter((c) => listed.includes(c.school)).map((c) => c.code))
  expect(uni.programs.flatMap((p) => p.requirements.flatMap((r) => (r.kind === 'credits' ? r.match.codes ?? [] : []))).filter((c) => away.has(c))).toEqual([])
  const course = uni.courses.find((c) => away.has(c.code) && c.noPrereq && !c.restriction && c.credits)!
  const student = { attempts: [], complete: true, plan: [] }
  expect(eligibility(uni, course, { ...student, degree: uni.degrees[0].id }, uni.terms[0].id).label).toBe('Another school')
  expect(eligibility(uni, course, { ...student, degree: course.school }, uni.terms[0].id).label).toBe('No prerequisites listed')
})
