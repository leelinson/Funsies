export type UniversityId = 'uoft' | 'nyu' | 'purdue'
/** Monday is 1. The week on screen stops at Friday, so weekend classes are named beside it. */
export type Day = 1 | 2 | 3 | 4 | 5 | 6 | 7
export type Season = 'fall' | 'january' | 'winter' | 'spring' | 'summer'

/** Prerequisites use one small rule tree. `manual` is original wording we cannot evaluate. */
export type Rule =
  | { all: Rule[] }
  | { any: Rule[] }
  | { n: number; of: Rule[] }
  | { course: string; min?: string; /** Can be taken in the same term. */ together?: true }
  | { manual: string }

export type Course = {
  code: string
  title: string
  credits: number
  level: number
  dept: string
  /** Id of the Degree whose school teaches it. Its credits are 0 when they vary or no page gives them. */
  school: string
  /** How the official description opens. The whole text belongs to the university, so it stays on `url`. */
  about: string
  /** True when the official page says more than `about` does. */
  more?: boolean
  /** Official page this came from, and the day it was read. */
  url?: string
  date?: string
  topics: string[]
  /** Taught to graduate students. Shown with its times, but never suggested or counted toward an undergraduate degree. */
  graduate?: true
  /** Breadth category or core area. */
  group?: string
  prereq?: Rule
  /** The official page was read and names no prerequisite. Without this or `prereq` nobody knows, so nothing may be claimed. */
  noPrereq?: true
  /** The official limit on who may register, in its own words. It is separate from prerequisites. */
  restriction?: string
  /** Courses that rule this one out once you have them. One side alone may say so: CSC148H1 can follow CSC108H1, not the reverse. */
  exclusions?: string[]
  permission?: string
  /** Only first-year students can take it. */
  firstYear?: true
  /** Students outside these schools (Degree ids) face a restriction, explained in `text`. */
  reserved?: { schools: string[]; text: string }
  /** When it runs, see `seasonsFrom`. Empty when the source names no term. Terms without published sections rely on this. */
  seasons: Season[]
  /** Facts from one past sample syllabus. Never a promise about a future term. */
  syllabus?: { from: string; hours: [number, number]; parts: { name: string; weight: number }[] }
}

export type Meeting = { day: Day; start: number; end: number; weeks?: 'odd' | 'even' }

export type Section = {
  id: string
  course: string
  term: string
  comp: string
  code: string
  officialId: string
  instructor?: string
  /** The name as printed, when it is too short to say who somebody is. */
  teacher?: string
  /** Ids of others teaching it with them. */
  also?: string[]
  /** From a list a member of the project supplied, not from an official page. */
  supplied?: true
  /** What this section is about, when sections of one course differ. */
  topic?: string
  /** 'tba' is unknown, never conflict-free. 'async' has no set time. */
  meetings: Meeting[] | 'tba' | 'async'
  /** Set when the section runs outside its term, such as a full-year course. */
  from?: string
  to?: string
  /** Codes of sections this one must be taken with. */
  links?: string[]
  /** 'unknown' when the source sets no number of seats. */
  status: 'open' | 'full' | 'cancelled' | 'unknown'
  /** Taken, available in total, and waiting, on the university's `dataAsOf` day. */
  seats?: [number, number, number]
  /** Place id. Missing means the room is not announced, or online. */
  place?: string
}
/** Buildings share an area when walking between them takes under ten minutes. */
export type Place = { id: string; name: string; area: string }

export type Instructor = { id: string; name: string; title: string; dept: string; taught: Record<string, string[]> }

export type Term = {
  id: string
  name: string
  season: Season
  start: string
  end: string
  /** True when sections exist, so a timetable can be built. */
  published: boolean
}

export type Match = { codes?: string[]; dept?: string; minLevel?: number; school?: string }
export type Requirement = { id: string; label: string; text: string } & (
  | { kind: 'credits'; need: number; match: Match; /** Counted without using the course up. */ shared?: boolean }
  | { kind: 'spread'; groups: string[]; each: number; count: number; alt?: { full: number; half: number } }
  | { kind: 'manual' }
)

/** Focuses and certificates are extras, and a dual degree is a full degree of its own. None of them count toward a mix. */
export type ProgramKind = 'specialist' | 'major' | 'minor' | 'concentration' | 'focus' | 'certificate' | 'dual'
export type Program = { id: string; name: string; kind: ProgramKind; /** Degree ids it can be added to. */ schools: string[]; requirements: Requirement[]; /** Some of its credits could not be turned into checks, so nothing may say how far along it is. */ partial?: true; /** Official page the requirements were read from. */ source?: { url: string; date: string } }

/** Rules every student in a school shares, whatever program they add. */
export type Degree = {
  id: string
  /** Pathway has this school's programs, courses and class times, but not its rules, so nothing may say how far along a student is. */
  listed?: true
  name: string
  school: string
  requirements: Requirement[]
  /** Accepted program mixes, such as { label: 'Two majors', kinds: { major: 2 } }. */
  combinations: { label: string; kinds: Partial<Record<ProgramKind, number>> }[]
  /** Most courses that may count toward two programs at once, when the school sets a limit. */
  shareLimit?: { courses: number; text: string }
  /** Ceilings, such as too many credits in one department or outside the school. */
  limits: { id: string; label: string; text: string; max: number; match?: Match; /** Applies to each department in turn. */ perDept?: boolean; /** Counts courses taught by other schools. */ outside?: boolean }[]
}

export type University = {
  id: UniversityId
  name: string
  short: string
  city: string
  registrar: { name: string; url: string }
  /** Official places a student would otherwise open in other tabs. */
  links: { catalogue: { name: string; url: string }; sections: { name: string; url: string }; audit: { name: string; url: string } }
  timeZone: string
  creditStep: string
  /** Credits in a usual term, and the most allowed without special permission. */
  load: { usual: number; max: number; summerMax: number }
  /** A student with this many credits is past first year. */
  secondYearAt?: number
  /** Letter scale from lowest to highest, or null when grades are numbers. */
  letters: string[] | null
  pass: string
  gradeHint: string
  groupLabel: string
  source: string
  dataAsOf: string
  /** 'this year' when seasons come from one year's timetable and not from a stated pattern. */
  seasonsFrom?: 'this year'
  /** The pages sections came from, when there is more than one. `code` is part of the course codes on each, and empty for supplied sections. Students can also bring their own times. */
  sectionsFrom?: { code: string; name: string; url: string; date: string; /** What the source leaves out. */ note?: string }[]
  /** Second halves of full-year courses that began before the first term. Only for students already in one. */
  yearLong?: Section[]
  /** In date order, from the next bookable term to a few years out. */
  terms: Term[]
  degrees: Degree[]
  programs: Program[]
  courses: Course[]
  sections: Section[]
  places: Place[]
  /** Minutes between areas, keyed 'a|b' in alphabetical order. Same area is `walkWithin`. */
  walk: Record<string, number>
  walkWithin: number
  /** Minutes before the listed end that classes actually finish. */
  endsEarly?: number
  instructors: Instructor[]
  sample: { degree: string; programs: string[]; attempts: Attempt[]; saved: string[]; paste: string }
}

/** `term` is the name of the term it was taken in, when known. */
export type Attempt = { code: string; grade?: string; status: 'done' | 'now'; term?: string }
export type Planned = { code: string; term: string; sections: string[]; locked?: boolean }
export type Block = { id: string; label: string; days: Day[]; start: number; end: number }
export type Prefs = {
  daysOff: Day[]
  notBefore: number | null
  notAfter: number | null
  /** Longest wanted break between classes, in minutes. */
  maxGap: number | null
  avoidFull: boolean
  /** Leave enough time to walk between buildings. */
  travel: boolean
  /** Preferred instructor ids. */
  instructors: string[]
}
/** A plan that is not the one being edited. The active plan lives on the profile itself. */
export type Scenario = { id: string; name: string; degree: string | null; programs: string[]; plan: Planned[]; away: string[] }
/** A saved timetable for one term. */
export type Variation = { id: string; name: string; term: string; plan: Planned[] }

/** Everything a guest enters for one university. Kept apart per university so data never mixes. */
export type Profile = {
  degree: string | null
  programs: string[]
  attempts: Attempt[]
  /** The student says the history is their full record, so a missing course really is missing. */
  complete: boolean
  saved: string[]
  /** Name of the active scenario. */
  name: string
  plan: Planned[]
  /** Terms spent on leave, work or anything else without courses. */
  away: string[]
  scenarios: Scenario[]
  variations: Variation[]
  blocks: Block[]
  /** Class times the student brought, for a university whose own Pathway may not read. */
  own?: Section[]
  prefs: Prefs
  term: string
  /** Planned credits per main term, used only to project graduation. */
  pace: number
}
