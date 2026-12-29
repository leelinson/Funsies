import { expect, test } from 'vitest'
import * as edit from '../../src/domain/edit'
import type { Planned, Profile } from '../../src/domain/types'
import { section, uni } from './fixtures'

const put = (code: string, term = 'fall', sections: string[] = []): Planned => ({ code, term, sections })
const profile = (more: Partial<Profile> = {}): Profile => ({
  degree: 'arts', programs: ['p'], attempts: [], complete: true, saved: [], name: 'Main plan', plan: [], away: [], scenarios: [], variations: [], blocks: [],
  prefs: { daysOff: [], notBefore: null, notAfter: null, maxGap: null, avoidFull: false, travel: true, instructors: [] }, term: 'fall', pace: 2, reviews: [], ...more,
})
const u = uni({
  sections: [
    section('A LEC1', [], { links: ['TUT1'] }), section('A LEC2', [], { links: ['TUT2'] }), section('A TUT1', []), section('A TUT2', []), section('B LEC1', []),
  ],
})

test('planning a course twice moves it, and leaves the original profile alone', () => {
  const p = profile({ plan: [put('A', 'fall', ['A LEC1']), put('B')] })
  const before = structuredClone(p)
  expect(edit.planCourse('A', 'winter')(p).plan).toEqual([put('A', 'winter'), put('B')])
  expect(edit.planCourse('C', 'winter', ['x'])(p).plan).toHaveLength(3)
  expect(p).toEqual(before)
})

test('moving drops sections, and moving nowhere changes nothing', () => {
  const p = profile({ plan: [put('A', 'fall', ['A LEC1'])] })
  expect(edit.moveCourse('A', 'winter')(p).plan).toEqual([put('A', 'winter')])
  expect(edit.moveCourse('A', 'fall')(p)).toBe(p)
})

test('drop, lock, save and set sections', () => {
  const p = profile({ plan: [put('A'), put('B')], saved: ['A'] })
  expect(edit.dropCourse('A')(p).plan).toEqual([put('B')])
  expect(edit.dropCourse('none')(p).plan).toEqual(p.plan)
  const locked = edit.toggleLock('A')(p)
  expect(locked.plan.map((x) => !!x.locked)).toEqual([true, false])
  expect(edit.toggleLock('A')(locked).plan[0].locked).toBe(false)
  expect(edit.toggleSaved('A')(p).saved).toEqual([])
  expect(edit.toggleSaved('B')(p).saved).toEqual(['A', 'B'])
  expect(edit.setSections('B', ['B LEC1'])(p).plan).toEqual([put('A'), put('B', 'fall', ['B LEC1'])])
})

test('swapping a lecture keeps only the tutorial that goes with it', () => {
  const p = profile({ plan: [put('A', 'fall', ['A LEC1', 'A TUT1'])] })
  expect(edit.swapSection(u, 'A', 'A LEC2')(p).plan[0].sections).toEqual(['A LEC2'])
  expect(edit.swapSection(u, 'A', 'A LEC1')(p).plan[0].sections).toEqual(['A TUT1', 'A LEC1'])
  expect(edit.swapSection(u, 'A', 'none')(p)).toBe(p)
})

test('a timetable is applied to its own term, each section to its own course', () => {
  const p = profile({ plan: [put('A'), put('B'), put('A2', 'winter', ['keep'])] })
  expect(edit.applySections('fall', ['A LEC1', 'B LEC1', 'gone'], u)(p).plan.map((x) => x.sections)).toEqual([['A LEC1'], ['B LEC1'], ['keep']])
})

test('scenarios: clone, edit, switch there and back without losing either', () => {
  const start = profile({ plan: [put('A')] })
  const copy = edit.dropCourse('A')(edit.cloneScenario('Try')(start))
  expect(copy).toMatchObject({ name: 'Try', plan: [], scenarios: [{ name: 'Main plan', plan: [put('A')] }] })
  const sid = copy.scenarios[0].id
  const back = edit.switchScenario(sid)({ ...copy, degree: 'other', programs: [] })
  expect(back).toMatchObject({ name: 'Main plan', degree: 'arts', programs: ['p'], plan: [put('A')], scenarios: [{ id: sid, name: 'Try', degree: 'other', programs: [], plan: [] }] })
  expect(edit.switchScenario('none')(copy)).toBe(copy)
  expect(edit.deleteScenario(sid)(copy)).toMatchObject({ name: 'Try', scenarios: [] })
})

test('variations hold one term, and a course never ends up planned twice', () => {
  const saved = edit.saveVariation('Mornings')(profile({ plan: [put('A', 'fall', ['A LEC1']), put('B', 'winter')] }))
  expect(saved.variations).toMatchObject([{ name: 'Mornings', term: 'fall', plan: [put('A', 'fall', ['A LEC1'])] }])
  const vid = saved.variations[0].id
  const changed = { ...saved, term: 'winter', plan: [put('A', 'winter'), put('B', 'winter'), put('C')] }
  expect(edit.applyVariation(vid)(changed)).toMatchObject({ term: 'fall', plan: [put('B', 'winter'), put('A', 'fall', ['A LEC1'])] })
  expect(edit.applyVariation('none')(changed)).toBe(changed)
  expect(edit.deleteVariation(vid)(changed).variations).toEqual([])
})

test('time away toggles, and planning a course in that term ends it', () => {
  const p = edit.toggleAway('fall')(edit.toggleAway('winter')(profile()))
  expect(p.away).toEqual(['winter', 'fall'])
  expect(edit.toggleAway('fall')(p).away).toEqual(['winter'])
  expect(edit.planCourse('A', 'winter')(p)).toMatchObject({ away: ['fall'], plan: [{ code: 'A', term: 'winter' }] })
})
