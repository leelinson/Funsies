import type { Course, University } from './types'

export const plain = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'\u2019]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
const tight = (s: string) => plain(s).replace(/ /g, '')
export const FILLER = /^(a|an|and|the|of|to|in|on|for|with|by)$/
const SYNONYMS: Record<string, string> = {
  programming: 'coding', coding: 'programming', stats: 'statistics', econ: 'economics', psych: 'psychology',
  math: 'calculus', ai: 'computing', cs: 'computing', bio: 'biology', art: 'visual', finance: 'financial',
}

/** At most one insert, delete, swap of a letter or neighbouring transposition. */
export function nearly(a: string, b: string): boolean {
  if (a === b) return true
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)) return true
  return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)
}

/** Ranked matches: exact code, then code prefix, then words in title, topics, department or instructor. */
export function search(uni: University, query: string, term: string): Course[] {
  if (!query.trim()) return uni.courses
  const q = tight(query)
  if (!q) return []
  const all = plain(query).split(' ')
  const words = all.some((w) => !FILLER.test(w)) ? all.filter((w) => !FILLER.test(w)) : all
  const exact = rank(uni, q, words, term, false)
  // Guess at typos only when nothing matches as typed, so "chem" never brings up Professor Chen.
  return exact.length ? exact : rank(uni, q, words, term, true)
}

function rank(uni: University, q: string, words: string[], term: string, typos: boolean): Course[] {
  const scored = uni.courses.map((course) => {
    const code = tight(course.code)
    if (code === q) return { course, score: 1000 }
    if (code.startsWith(q)) return { course, score: 500 }
    if (/\d/.test(q) && code.includes(q)) return { course, score: 400 }
    const teachers = uni.sections
      .filter((s) => s.course === course.code && s.term === term)
      .map((s) => uni.instructors.find((i) => i.id === s.instructor)?.name ?? '')
    const fields: [string, number][] = [[course.title, 30], [course.topics.join(' '), 20], [teachers.join(' '), 20], [course.dept, 10], [course.about, 4]]
    let score = 0
    for (const w of words) {
      let best = code.startsWith(w) || (/\d/.test(w) && code.includes(w)) || plain(course.code).split(' ').includes(w) ? 40 : 0
      for (const [text, weight] of fields)
        for (const t of plain(text).split(' ')) {
          if (!t) continue
          if (t === w || (w.length > 2 && t.startsWith(w))) best = Math.max(best, weight)
          else if (t === SYNONYMS[w]) best = Math.max(best, weight * 0.8)
          else if (typos && w.length > 3 && !/\d/.test(w) && nearly(w, t)) best = Math.max(best, weight * 0.5)
        }
      if (!best) return { course, score: 0 }
      score += best
    }
    return { course, score }
  })
  return scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score || a.course.code.localeCompare(b.course.code)).map((s) => s.course)
}
