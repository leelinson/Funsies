'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { universities } from '../data'
import { audit, effect, type Audit } from '../domain/audit'
import { courseOf } from '../domain/rules'
import type { Context } from '../domain/context'
import type { Attempt, Block, Degree, Planned, Prefs, Profile, Program, Scenario, Section, Term, University, UniversityId, Variation } from '../domain/types'

type Doc = { v: 2; uni: UniversityId | null; profiles: Partial<Record<UniversityId, Profile>> }

const KEY = 'pathway:v2'
const OLD = 'pathway:v1'
/** The email of whoever is logged in. Their plan is under KEY; the plans of others who logged out wait under KEY and their email. */
const WHO = 'pathway:user'
export const blank = (uni: University): Profile => ({
  degree: null, programs: [], attempts: [], complete: false, saved: [], name: 'Main plan', plan: [], away: [], scenarios: [], variations: [],
  blocks: [], prefs: { daysOff: [], notBefore: null, notAfter: null, maxGap: null, avoidFull: false, travel: true, instructors: [] },
  term: uni.terms[0].id, pace: uni.load.usual,
})

/** Course codes from the sample data Pathway shipped before it had real courses. */
const INVENTED = /^[A-Z]{2}X\d|-UX /

/** The university with the class times this student brought. */
const withOwn = (uni: University, own?: Section[]): University => (own?.length ? { ...uni, sections: [...uni.sections.filter((s) => !own.some((o) => o.course === s.course && o.term === s.term && (o.code === s.code || s.supplied))), ...own] } : uni)

/** Stored data can be old or hand-edited: keep known keys only and drop references that no longer exist. */
export function clean(from: University, p: Record<string, unknown>): Profile {
  const base = blank(from)
  const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? v.filter((x) => x && typeof x !== 'number') : [])
  const course = (c: unknown) => !!courseOf(uni, c as string)
  const term = (t: unknown) => uni.terms.some((x) => x.id === t)
  const text = (v: unknown, or: string) => (typeof v === 'string' && v ? v.slice(0, 80) : or)
  const own = list<Section>(p.own).filter((s) => [s.id, s.comp, s.code, s.officialId].every((x) => typeof x === 'string') && from.courses.some((c) => c.code === s.course) && from.terms.some((t) => t.id === s.term)
    && Array.isArray(s.meetings) && s.meetings.every((m) => m && [1, 2, 3, 4, 5, 6, 7].includes(m.day) && typeof m.start === 'number' && typeof m.end === 'number' && m.start < m.end))
    .map((s): Section => ({ id: s.id, course: s.course, term: s.term, comp: s.comp, code: s.code, officialId: s.officialId, meetings: s.meetings, status: 'unknown' }))
  const uni = withOwn(from, own)
  const plan = (v: unknown) => {
    const seen = new Set<string>()
    return list<Planned>(v).filter((x) => course(x.code) && term(x.term) && !seen.has(x.code) && seen.add(x.code)).map((x): Planned => ({
      code: x.code, term: x.term, ...(x.locked === true && { locked: true }),
      sections: list<string>(x.sections).filter((id) => uni.sections.some((s) => s.id === id && s.course === x.code && s.term === x.term)),
    }))
  }
  // Version 1 held one `program` and took the school from it.
  const programs = (v: unknown) => list<string>(v).filter((id) => uni.programs.some((x) => x.id === id))
  const chosen = programs(p.programs ?? [p.program])
  const degree = (v: unknown, from: string[]) =>
    uni.degrees.find((d) => d.id === v)?.id ?? uni.programs.find((x) => x.id === from[0])?.schools[0] ?? null
  const prefs = (p.prefs ?? {}) as Partial<Prefs> & { freeFriday?: boolean }
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  return {
    degree: degree(p.degree, chosen), programs: chosen,
    attempts: list<Attempt>(p.attempts).filter((a) => typeof a.code === 'string' && (a.status === 'done' || a.status === 'now') && !INVENTED.test(a.code)),
    complete: p.complete === true, saved: [...new Set(list<string>(p.saved).filter(course))], name: text(p.name, base.name), plan: plan(p.plan), away: list<string>(p.away).filter(term),
    scenarios: list<Scenario>(p.scenarios).filter((s) => typeof s.id === 'string').map((s) => {
      const own = programs(s.programs)
      return { id: s.id, name: text(s.name, 'Plan'), degree: degree(s.degree, own), programs: own, plan: plan(s.plan), away: list<string>(s.away).filter(term) }
    }),
    variations: list<Variation>(p.variations).filter((v) => typeof v.id === 'string' && term(v.term))
      .map((v) => ({ id: v.id, name: text(v.name, 'Timetable'), term: v.term, plan: plan(v.plan).filter((x) => x.term === v.term) })),
    ...(own.length && { own }),
    blocks: list<Block>(p.blocks).filter((b) => typeof b.id === 'string' && Array.isArray(b.days) && num(b.start) !== null && num(b.end) !== null && b.start < b.end)
      .map((b) => ({ ...b, label: text(b.label, 'Busy') })),
    prefs: {
      daysOff: Array.isArray(prefs.daysOff) ? prefs.daysOff.filter((d) => [1, 2, 3, 4, 5].includes(d)) : prefs.freeFriday ? [5] : [],
      notBefore: num(prefs.notBefore), notAfter: num(prefs.notAfter), maxGap: num(prefs.maxGap),
      avoidFull: prefs.avoidFull === true, travel: prefs.travel !== false,
      instructors: list<string>(prefs.instructors).filter((id) => uni.instructors.some((i) => i.id === id)),
    },
    term: term(p.term) ? (p.term as string) : base.term,
    pace: Math.min(uni.load.max, Math.max(Number(uni.creditStep), num(p.pace) ?? base.pace)),
  }
}

const EMPTY: Doc = { v: 2, uni: null, profiles: {} }
function load(key = KEY): Doc {
  const empty = EMPTY
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? (key === KEY ? localStorage.getItem(OLD) : null) ?? 'null')
    if (!raw || (raw.v !== 1 && raw.v !== 2)) return empty
    const profiles: Doc['profiles'] = {}
    for (const uni of universities) {
      const p = raw.profiles?.[uni.id]
      if (p && typeof p === 'object') profiles[uni.id] = clean(uni, p)
    }
    return { v: 2, uni: universities.some((u) => u.id === raw.uni) ? raw.uni : null, profiles }
  } catch {
    return empty
  }
}

export const VIEWS = ['home', 'overview', 'degree', 'explore', 'timetable', 'professors', 'saved', 'setup'] as const
export type View = (typeof VIEWS)[number]
/**
 * Everything on screen that Back, reload and links should restore.
 * `course` and `prof` open side panels; `prof` sits on top of `course`. `compare` is 'courses:A,B' or 'profs:a,b'.
 */
export type Route = {
  view: View
  tab?: string
  course?: string
  prof?: string
  compare?: string
  /** Encoded course filters. */
  f?: string
  checklist?: '1'
}
const FIELDS = ['tab', 'course', 'prof', 'compare', 'f', 'checklist'] as const

function readRoute(uni: UniversityId | null): Route {
  const p = new URLSearchParams(location.search)
  const view = p.get('view') as View
  return {
    view: VIEWS.includes(view) ? view : uni ? 'overview' : 'home',
    ...Object.fromEntries(FIELDS.flatMap((k) => (p.get(k) ? [[k, p.get(k)]] : []))),
  }
}

export type Toast = { id: number; text: string; detail?: string; undo?: () => void }
type Store = {
  /** Email of the student using this browser. It names a plan and proves nothing, because there is no server to ask. */
  user: string | null
  login: (email: string) => void
  logout: () => void
  /** Null until a university is picked. */
  uni: University | null
  profile: Profile
  term: Term
  degree: Degree | null
  programs: Program[]
  audit: Audit | null
  route: Route
  toast: Toast | null
  saveFailed: boolean
  palette: boolean
  setPalette: (open: boolean) => void
  /** Opens a university, optionally replacing its profile. */
  enter: (id: UniversityId, profile?: Profile) => void
  /**
   * Changes the profile. Pass `say` to show a message with Undo; what the change did to the degree is added to it.
   * Prefer the edits in domain/edit.ts.
   */
  change: (fn: (p: Profile) => Profile, say?: string) => void
  /** Merges into the current route. `replace` skips a new Back entry: use it for typing and for closing things. */
  go: (to: Partial<Route>, replace?: boolean) => void
  /** Opens a screen from a clean state: panels, filters and tabs are dropped unless given. */
  open: (view: View, to?: Partial<Route>) => void
  /** Opens a screen where the student left it, for the main navigation. The screen already open starts over. */
  visit: (view: View) => void
  /** How far down the screen being opened was scrolled. */
  scroll: { current: number }
  dismiss: () => void
}
const Ctx = createContext<Store | null>(null)

export function auditOf(uni: University, p: Pick<Profile, 'degree' | 'programs' | 'attempts' | 'plan'>): Audit | null {
  const degree = uni.degrees.find((d) => d.id === p.degree)
  return degree ? audit(uni, degree, uni.programs.filter((x) => p.programs.includes(x.id)), p.attempts, p.plan) : null
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [doc, setDoc] = useState<Doc>(load)
  const [route, setRoute] = useState<Route>(() => readRoute(doc.uni))
  const [user, setUser] = useState(() => { try { return localStorage.getItem(WHO) } catch { return null } })
  const [toast, setToast] = useState<Toast | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const [palette, setPalette] = useState(false)
  const latest = useRef(doc)
  const routeRef = useRef(route)
  const places = useRef<Partial<Record<View, { route: Route; y: number }>>>({})
  const scroll = useRef(0)
  const leave = useCallback(() => {
    const { view, tab, f } = routeRef.current
    places.current[view] = { route: { view, tab, f }, y: window.scrollY }
  }, [])

  const commit = useCallback((next: Doc) => {
    latest.current = next
    setDoc(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }, [])

  useEffect(() => {
    const back = (e: PopStateEvent) => {
      const from = routeRef.current.view
      leave()
      routeRef.current = e.state?.route ?? readRoute(latest.current.uni)
      if (routeRef.current.view !== from) scroll.current = places.current[routeRef.current.view]?.y ?? 0
      setRoute(routeRef.current)
    }
    addEventListener('popstate', back)
    return () => removeEventListener('popstate', back)
  }, [leave])

  const show = useCallback((replace: boolean, next: Route) => {
    const query = new URLSearchParams(Object.entries(next).filter((e): e is [string, string] => !!e[1]))
    const how = replace ? 'replaceState' : 'pushState'
    // Embedded previews may refuse URL changes; the app still works from state.
    try {
      history[how]({ route: next }, '', `${location.pathname}?${query}`)
    } catch {
      try { history[how]({ route: next }, '') } catch { /* state only */ }
    }
    routeRef.current = next
    setRoute(next)
  }, [])
  const go = useCallback<Store['go']>((to, replace = false) => show(replace, { ...routeRef.current, ...to }), [show])
  const open = useCallback<Store['open']>((view, to) => { leave(); scroll.current = 0; show(false, { view, ...to }) }, [show, leave])
  const visit = useCallback<Store['visit']>((view) => {
    // Setup is a flow when it has a tab, so it is never resumed halfway.
    const place = view === routeRef.current.view || view === 'setup' ? undefined : places.current[view]
    leave()
    scroll.current = place?.y ?? 0
    show(false, place?.route ?? { view })
  }, [show, leave])

  const change = useCallback<Store['change']>((fn, say) => {
    const before = latest.current
    const uni = universities.find((u) => u.id === before.uni)
    if (!uni) return
    const old = before.profiles[uni.id] ?? blank(uni)
    const next = fn(old)
    if (next === old) return
    commit({ ...before, profiles: { ...before.profiles, [uni.id]: next } })
    if (say) setToast({
      id: Date.now(), text: say, detail: effect(auditOf(uni, old), auditOf(uni, next)) || undefined,
      undo: () => {
        commit({ ...latest.current, profiles: { ...latest.current.profiles, [uni.id]: old } })
        setToast(null)
      },
    })
  }, [commit])

  const dismiss = useCallback(() => setToast(null), [])
  const enter = useCallback<Store['enter']>((id, profile) => {
    const now = latest.current
    // Filters and places belong to one university, including the screen being left right now.
    if (now.uni !== id) { places.current = {}; routeRef.current = { view: 'home' } }
    commit({ ...now, uni: id, profiles: profile ? { ...now.profiles, [id]: profile } : now.profiles })
    setToast(null)
  }, [commit])

  /** Plans of students who logged out on this visit, for browsers that refuse to store them. */
  const away = useRef<Record<string, Doc>>({})
  const login = useCallback((typed: string) => {
    const email = typed.trim().toLowerCase()
    const kept = away.current[email] ?? load(`${KEY}:${email}`)
    // A plan started before logging in goes with a new email, never over a plan that email already has.
    if (kept.uni) commit(kept)
    try { localStorage.setItem(WHO, email) } catch { /* lasts for this visit */ }
    setUser(email)
    if (kept.uni && routeRef.current.view === 'setup') show(true, { view: 'overview' })
  }, [commit, show])
  const logout = useCallback(() => {
    if (!user) return
    away.current[user] = latest.current
    try {
      localStorage.setItem(`${KEY}:${user}`, JSON.stringify(latest.current))
      localStorage.removeItem(WHO)
      localStorage.removeItem(OLD)
    } catch { /* kept for this visit */ }
    setUser(null)
    places.current = {}
    routeRef.current = { view: 'home' }
    commit(EMPTY)
    setToast(null)
    open('home')
  }, [user, commit, open])

  const own = doc.uni && doc.profiles[doc.uni]?.own
  const uni = useMemo(() => { const base = universities.find((u) => u.id === doc.uni); return base ? withOwn(base, own || undefined) : null }, [doc.uni, own])
  const value = useMemo<Store>(() => {
    const from = uni ?? universities[0]
    const profile = (uni && doc.profiles[uni.id]) ?? blank(from)
    return {
      user, login, logout, uni, profile, route, toast, saveFailed, palette, setPalette, enter, change, go, open, visit, scroll,
      term: from.terms.find((t) => t.id === profile.term) ?? from.terms[0],
      degree: from.degrees.find((d) => d.id === profile.degree) ?? null,
      programs: from.programs.filter((p) => profile.programs.includes(p.id)),
      audit: uni ? auditOf(uni, profile) : null,
      dismiss,
    }
  }, [user, login, logout, doc, uni, route, toast, saveFailed, palette, enter, change, go, open, visit, dismiss])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}
/** What stands in for progress at a school whose rules Pathway has not checked. */
export const unchecked = (school: string) => `Pathway does not check the rules of ${school} yet. Follow the official page of your program.`
/** For everything shown after a university is picked. `ctx` is what the domain functions take. */
export function useUni() {
  const s = useStore()
  const { uni, profile, term, audit } = s
  if (!uni) throw new Error('No university picked')
  const ctx = useMemo<Context>(() => ({ uni, profile, term, audit }), [uni, profile, term, audit])
  return { ...s, uni, ctx }
}

export { courseOf } from '../domain/rules'
export const profOf = (uni: University, id?: string) => uni.instructors.find((i) => i.id === id)
export const sectionsOf = (uni: University, ids: string[]): Section[] => ids.flatMap((id) => uni.sections.find((s) => s.id === id) ?? [])
export const num = (uni: University, n: number) => n.toFixed(uni.creditStep === '0.5' || n % 1 ? 1 : 0)
/** Credits of an ordinary one-term course. */
export const usualCourse = (uni: University) => ({ uoft: 0.5, nyu: 4, purdue: 3 })[uni.id]
export const credits = (uni: University, n: number) => `${num(uni, n)} ${n === 1 ? 'credit' : 'credits'}`
export const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`
/** Related subjects share a colour. The rest get one from their letters. */
const SUBJECTS = ['ECO ECON RSM MGT MGMT FINC ACCT', 'PSY PSYC PSYCH COG', 'CSC CSCI CS STA STAT JSC', 'SOC ANT ANTH GGR JOUR', 'MAT MATH MA APM', 'BIO BIOL EEB ENV ENVST HMB CHM CHEM NEURL', 'PHL PHIL HPS PHY PHYS AST', 'HIS HIST POL PPG', 'LAT CLA CLASS FRE GER ITA SPAN'].map((x) => x.split(' '))
const subject = (code: string) => /^[A-Z]+/.exec(code)?.[0] ?? code
/** A course has its subject's colour everywhere: degree, calendar and results. A second one in the plan gets another tone. */
export const hue = (p: Profile, code: string) => {
  const own = subject(code)
  const at = SUBJECTS.findIndex((s) => s.includes(own))
  const tone = p.plan.filter((x) => subject(x.code) === own).findIndex((x) => x.code === code) % 3
  return `h${at < 0 ? [...own].reduce((t, c) => t + c.charCodeAt(0), 0) % 9 : at}${tone > 0 ? ` t${tone}` : ''}`
}
export const sampleProfile = (uni: University): Profile => ({
  ...blank(uni), degree: uni.sample.degree, programs: uni.sample.programs, attempts: uni.sample.attempts, saved: uni.sample.saved, complete: true,
})
