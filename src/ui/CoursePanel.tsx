'use client'
import { ArrowUpRight, CalendarCheck, CalendarDays, CalendarX, CircleHelp, Clock, GitCompareArrows, GraduationCap, type LucideIcon } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { listed } from '../domain/audit'
import { NO_FILTERS, encode, facts } from '../domain/discover'
import { setSections } from '../domain/edit'
import { chain, runsIn } from '../domain/roadmap'
import { check, clashes, running, swaps } from '../domain/timetable'
import type { Course } from '../domain/types'
import { CheckList, FitTag, Fold, Icon, IconButton, MiniWeek, Panel, Tabs } from './kit'
import { AddCourse, Face, RatingsLink, SaveCourse, SectionPicker } from './parts'
import { nice } from './TimetableFacts'
import { counted as countedIn, hours, levelText, progress, timesOf } from './exploreFacts'
import { courseOf, credits, hue, plural, useUni } from './store'
import './CoursePanel.css'

/** A professor opens on top of this panel, so going back should land where the student was reading. */
let left: { code: string; top: number; tab: string } | null = null

export function CoursePanel({ code }: { code: string }) {
  const { uni, go, open, profile, term } = useUni()
  const course = courseOf(uni, code)
  const body = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const [tab, setTab] = useState(() => ({ code, id: left?.code === code ? left.tab : 'about' }))
  if (tab.code !== code) setTab({ code, id: left?.code === code ? left.tab : 'about' })
  const shown = useRef(tab.id)
  shown.current = tab.id
  useLayoutEffect(() => {
    const box = body.current?.parentElement
    if (box && left?.code === code) box.scrollTop = left.top
    left = null
    return () => { if (box && !closing.current) left = { code, top: box.scrollTop, tab: shown.current } }
  }, [code])
  const close = () => { closing.current = true; go({ course: undefined }, true) }
  if (!course) return <Panel title={code} label={code} onClose={close}><p>Pathway does not have this course for {uni.short}.</p></Panel>
  const here = profile.plan.some((p) => p.code === code && p.term === term.id)
  return <Panel title={course.code} label={`${course.code} ${course.title}`} onClose={close}
    actions={<><IconButton icon={GitCompareArrows} label="Compare with other courses" onClick={() => go({ compare: `courses:${code}` })} /><SaveCourse code={code} /></>}
    footer={<><AddCourse course={course} primary />{here && <button type="button" className="btn" onClick={() => open('timetable')}><Icon as={CalendarDays} />Open timetable</button>}<AlreadyHad course={course} /></>}>
    <div ref={body} className="course"><Body course={course} tab={tab.id} pick={(id) => setTab({ code, id })} /></div>
  </Panel>
}

function AlreadyHad({ course }: { course: Course }) {
  const { profile } = useUni()
  const had = profile.attempts.find((a) => a.code === course.code)
  return had ? <span className="soft small">{had.status === 'now' ? 'In progress' : 'Completed'}{had.term && `, ${had.term}`}{had.grade && `. Grade ${had.grade}`}</span> : null
}

/** One question a student would ask, answered. */
const Answer = ({ icon, tone, children }: { icon: LucideIcon; tone: 'good' | 'warn' | 'bad' | 'none'; children: ReactNode }) => (
  <li><span className={`tag ${tone}`}><Icon as={icon} /></span><div className="stack tight">{children}</div></li>
)

function Body({ course, tab, pick }: { course: Course; tab: string; pick: (tab: string) => void }) {
  const { uni, profile, term, audit, ctx, open, change } = useUni()
  const x = facts(ctx, course)
  const { code } = course
  const work = hours(x)
  const { mine, set } = timesOf(ctx, x)
  const planned = mine ? set : []
  const rest = running(uni, profile, term.id, code)
  const bad = planned.filter((s) => clashes(check(ctx, s, rest)))
  const other = bad.length ? swaps(ctx, code) : []
  const counted = countedIn(ctx, code)
  const read = uni.sections.find((s) => s.course === code && s.term === term.id && !profile.own?.includes(s))
  const sourced = read && uni.sectionsFrom?.find((f) => (read.supplied ? !f.code : f.code && code.includes(f.code)))
  const barred = (course.exclusions ?? []).filter((c) => courseOf(uni, c))
  const others = (course.exclusions?.length ?? 0) - barred.length
  const explore = (key: string) => open('explore', { f: encode({ ...NO_FILTERS, req: key }) })

  return <>
    <header className={`stack tight course-top ${hue(profile, code)}`}>
      <h2 className="course-title">{course.title}</h2>
      <p className="soft small">{credits(uni, course.credits)}, {course.dept}, {levelText(course.level)}{course.group && `, ${course.group}`}</p>
    </header>
    <Tabs label={`About ${code}`} value={tab} onChange={pick} options={[{ value: 'about', label: 'About' }, { value: 'times', label: 'Times' }, { value: 'professors', label: 'Professors' }, { value: 'more', label: 'More' }]} />

    {tab === 'about' && <>
    <p className="course-about">{course.about}</p>
    <section aria-label="Does it work for you?">
      <ul className="course-answers">
        <li><FitTag fit={x.fit} />
          {x.fit.notes.map((n) => <p key={n} className="course-note">{n}</p>)}
          {x.fit.check ? <Fold open={x.fit.status === 'blocked' || x.fit.status === 'unknown'} summary="Prerequisites"><CheckList check={x.fit.check} /></Fold> : !course.graduate && !course.noPrereq && <p className="soft course-note">No official page gives its prerequisites. Check with the department.</p>}
        </li>
        {!audit ? <Answer icon={CircleHelp} tone="none"><p><button type="button" className="link" onClick={() => open('setup')}>Add your degree</button> to see what it counts toward</p></Answer>
          : counted.length ? <Answer icon={GraduationCap} tone="good"><p className="strong">Counted in your degree</p>{counted.map((l) => <p key={l.key} className="between"><span>{l.req.label}</span><span className="soft nums small">{progress(ctx, l)}</span></p>)}</Answer>
          : x.helping.length ? <Answer icon={GraduationCap} tone="good"><p className="strong">{x.helping.length > 1 ? 'May count toward' : 'Counts toward'}</p>
            {x.helping.map((l) => <p key={l.key} className="between"><button type="button" className="link" onClick={() => explore(l.key)}>{l.req.label}</button><span className="soft nums small">{progress(ctx, l)}</span></p>)}</Answer>
          : <Answer icon={GraduationCap} tone="none">{course.graduate ? <p>Doesn't count toward an undergraduate degree</p> : <p>Elective credit only</p>}</Answer>}
        <Answer icon={bad.length ? CalendarX : { fits: CalendarCheck, clash: CalendarX, unknown: CircleHelp, none: CalendarDays }[x.fitTimes.state]} tone={bad.length ? 'bad' : ({ fits: 'good', clash: 'bad', unknown: 'warn', none: 'none' } as const)[x.fitTimes.state]}>
          <p className="strong">{bad.length ? `${bad.map((s) => s.code).join(' and ')} overlaps your timetable` : planned.length ? `In your ${term.name} timetable` : x.fitTimes.text}</p>
          {x.fitTimes.state !== 'fits' && <p className="soft small">{runsIn(uni, course)}.</p>}</Answer>
        {work && <Answer icon={Clock} tone="none"><p><span className="strong">{work.text} hours a week</span> <span className="soft small">from {work.from}</span></p></Answer>}
      </ul>
    </section>

    </>}

    {tab === 'times' && <section className="section" aria-label={`${term.name} times`}>
      {sourced && sourced.note && <p className="small soft">{sourced.note}</p>}
      {set.length > 0 && <div className="course-week"><MiniWeek profile={profile} sections={planned.length ? [...rest, ...set] : rest} ghost={planned.length ? [] : set} blocks={profile.blocks} bad={bad.map((s) => s.id)} tall={84} />
        <p className="small"><span className="soft">{planned.length ? 'Your week' : 'Dashed: how it fits'}</span></p></div>}
      {other.length > 0 && <div className="note bad"><div className="grow stack tight"><p className="strong">Switch to a set that fits</p>{other.slice(0, 3).map((o) => (
        <button key={o.sections.map((s) => s.id).join()} type="button" className="course-swap" onClick={() => change(setSections(code, o.sections.map((s) => s.id)), `${code} moved to ${o.sections.map((s) => s.code).join(' and ')}`)}>
          <span className="strong">{o.sections.map((s) => s.code).join(' and ')}</span><span className="small">{o.why}</span></button>))}</div></div>}
      <SectionPicker course={course} />
      <p className="soft small">{runsIn(uni, course)}.</p>
      <p className="soft small">{uni.sectionsFrom ? sourced && <a className="link" href={sourced.url} target="_blank" rel="noreferrer">{sourced.code ? `${sourced.name}, read ${nice(sourced.date)}` : `Check in ${sourced.name}`}<span className="sr"> (opens in a new tab)</span></a> : `Read ${nice(uni.dataAsOf)}`}</p>
    </section>}

    {tab === 'professors' && <Teachers course={course} />}

    {tab === 'more' && <><section className="section"><h2>Grading</h2>
      {course.syllabus ? <>
        <div className="course-parts" aria-hidden="true">{course.syllabus.parts.map((p) => <i key={p.name} style={{ flexGrow: p.weight }} />)}</div>
        <ul className="course-weights">{course.syllabus.parts.map((p) => <li key={p.name}><span>{p.name}</span><span className="nums strong">{p.weight}%</span></li>)}</ul>
        <p className="soft small">From one {course.syllabus.from} syllabus.</p>
      </> : <p className="soft">Grading and workload unknown.</p>}
    </section>

    {!!course.exclusions?.length && <section className="section"><h2>No Credit With</h2>
      <p>{listed(barred, 'or')}{others > 0 && `${barred.length ? ', or ' : ''}${plural(others, 'course')} not in Pathway`}.</p></section>}

    <Leads code={code} />

    <section className="section"><h2>Official Pages</h2>
      {course.url && <p><a className="link ratings-out" href={course.url} target="_blank" rel="noreferrer">{code}<Icon as={ArrowUpRight} size={13} /><span className="sr"> official page (opens in a new tab)</span></a> <span className="soft small">{(sourced && sourced.url === course.url ? sourced : uni.links.catalogue).name}, read {nice(course.date!)}</span></p>}
      <ul className="course-links">{[uni.links.catalogue, uni.links.sections, { name: uni.registrar.name, url: uni.registrar.url }].map((l) => (
        <li key={l.name}><a href={l.url} target="_blank" rel="noreferrer">{l.name}<Icon as={ArrowUpRight} size={13} /><span className="sr"> opens in a new tab</span></a></li>))}</ul>
      <p className="soft small">You register in {uni.registrar.name}, not here.</p>
    </section></>}
  </>
}

function Teachers({ course }: { course: Course }) {
  const { uni, term, go } = useUni()
  const now = new Set(uni.sections.flatMap((s) => (s.course === course.code && s.term === term.id && s.status !== 'cancelled' && s.instructor) || []))
  const people = uni.instructors.filter((i) => now.has(i.id) || i.taught[course.code]).sort((a, b) => Number(now.has(b.id)) - Number(now.has(a.id)))
  return <section aria-label="Professors">
    {people.length ? <ul className="list">{people.map((i) => <li key={i.id} className="course-prof"><Face name={i.name} code={course.code} />
      <div className="grow"><button type="button" className="link" onClick={() => go({ prof: i.id })}>{i.name}</button>
        <p className="soft small">{now.has(i.id) ? `Teaches it in ${term.name}` : `Taught it in ${i.taught[course.code].at(-1)}`}</p></div>
      <RatingsLink uni={uni} name={i.name} />
    </li>)}</ul> : <p className="soft">{uni.sectionsFrom ? 'Not in Pathway' : 'Not announced yet'}.</p>}
  </section>
}

function Leads({ code }: { code: string }) {
  const { uni, ctx, go } = useUni()
  const { needs, unlocks } = chain(uni, code)
  const row = (c: string) => {
    const course = courseOf(uni, c)
    return course && <li key={c}><button type="button" className="item" onClick={() => go({ course: c })}><span className="grow"><span className="code">{c}</span> <span>{course.title}</span></span><FitTag fit={facts(ctx, course).fit} /></button></li>
  }
  if (!needs.length && !unlocks.length) return null
  return <section className="section"><h2>Before and After</h2>
    {needs.length > 0 && <><h3 className="soft small">Take Before</h3><ul className="list">{needs.map(row)}</ul></>}
    {unlocks.length > 0 && <><h3 className="soft small">Opens Up</h3><ul className="list">{unlocks.map(row)}</ul></>}
  </section>
}
