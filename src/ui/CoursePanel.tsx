'use client'
import { ArrowUpRight, CalendarCheck, CalendarDays, CalendarX, CircleCheck, CircleHelp, Clock, GitCompareArrows, GraduationCap, PenLine, type LucideIcon } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { listed } from '../domain/audit'
import { NO_FILTERS, encode, facts } from '../domain/discover'
import { setSections } from '../domain/edit'
import { digest, externalSources, hasReviews, reviewsFor } from '../domain/reviews'
import { chain, runsIn } from '../domain/roadmap'
import { check, clashes, running, swaps, when } from '../domain/timetable'
import type { Course, Review } from '../domain/types'
import { CheckList, Demo, FitTag, Fold, Icon, IconButton, Menu, MiniWeek, Panel, Scale, Tag } from './kit'
import { nice } from './TimetableFacts'
import { AddCourse, ProfScore, SaveCourse, SectionPicker } from './parts'
import { counted as countedIn, hours, levelText, progress, timesOf } from './exploreFacts'
import { courseOf, credits, plural, profOf, useUni } from './store'
import './CoursePanel.css'

/** A professor opens on top of this panel, so going back should land where the student was reading. */
let left: { code: string; top: number } | null = null

export function CoursePanel({ code }: { code: string }) {
  const { uni, go, open, profile, term } = useUni()
  const course = courseOf(uni, code)
  const body = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  useLayoutEffect(() => {
    const box = body.current?.parentElement
    if (box && left?.code === code) box.scrollTop = left.top
    left = null
    return () => { if (box && !closing.current) left = { code, top: box.scrollTop } }
  }, [code])
  const close = () => { closing.current = true; go({ course: undefined }, true) }
  if (!course) return <Panel title={code} label={code} onClose={close}><p>Pathway does not have this course for {uni.short}. It may belong to the other university.</p></Panel>
  const here = profile.plan.some((p) => p.code === code && p.term === term.id)
  return <Panel title={course.code} label={`${course.code} ${course.title}`} onClose={close}
    actions={<><IconButton icon={GitCompareArrows} label="Compare with other courses" onClick={() => go({ compare: `courses:${code}` })} /><SaveCourse code={code} /></>}
    footer={<><AddCourse course={course} primary />{here && <button type="button" className="btn" onClick={() => open('timetable')}><Icon as={CalendarDays} />Open timetable</button>}<AlreadyHad course={course} /></>}>
    <div ref={body} className="course"><Body course={course} /></div>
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

function Body({ course }: { course: Course }) {
  const { uni, profile, term, audit, ctx, go, open, change } = useUni()
  const x = facts(ctx, course)
  const { code } = course
  const work = hours(x)
  const { mine, set } = timesOf(ctx, x)
  const planned = mine ? set : []
  const rest = running(uni, profile, term.id, code)
  const bad = planned.filter((s) => clashes(check(ctx, s, rest)))
  const other = bad.length ? swaps(ctx, code) : []
  const counted = countedIn(ctx, code)
  const barred = (course.exclusions ?? []).filter((c) => courseOf(uni, c))
  const others = (course.exclusions?.length ?? 0) - barred.length
  const explore = (key: string) => open('explore', { f: encode({ ...NO_FILTERS, req: key }) })

  return <>
    <header className="stack tight">
      <h2 className="course-title">{course.title}</h2>
      <p className="soft small">{credits(uni, course.credits)}, {course.dept}, {levelText(course.level)}{course.group && `, ${course.group}`}</p>
      <p className="course-about">{course.about}</p>
      {course.url && <p className="small"><a className="link" href={course.url} target="_blank" rel="noreferrer">{course.more ? 'Read the full description' : 'Official course page'}<Icon as={ArrowUpRight} size={13} /><span className="sr"> (opens in a new tab)</span></a> <span className="soft">{uni.links.catalogue.name}, read on {nice(course.date!)}</span></p>}
    </header>

    <section className="section"><h2>Does it work for you?</h2>
      <ul className="course-answers">
        <li><FitTag fit={x.fit} />
          {x.fit.notes.map((n) => <p key={n} className="course-note">{n}</p>)}
          {x.fit.check ? <Fold open={x.fit.status !== 'eligible' && x.fit.status !== 'taken'} summary="Prerequisite check"><CheckList check={x.fit.check} /></Fold> : <p className="soft course-note">No prerequisites.</p>}
          {!!course.exclusions?.length && <p className="soft course-note">No credit if you already have {listed(barred, 'or')}{others > 0 && `${barred.length ? ', or ' : ''}one of ${plural(others, 'course')} at other campuses or no longer listed`}.</p>}
        </li>
        {!audit ? <Answer icon={CircleHelp} tone="none"><p>Add your degree to see what it counts toward.</p><p><button type="button" className="link" onClick={() => open('setup')}>Add your degree</button></p></Answer>
          : counted.length ? <Answer icon={GraduationCap} tone="good"><p className="strong">Counted in your degree</p>{counted.map((l) => <p key={l.key} className="between"><span>{l.req.label}</span><span className="soft nums small">{progress(ctx, l)}</span></p>)}</Answer>
          : x.helping.length ? <Answer icon={GraduationCap} tone="good"><p className="strong">Moves {x.helping.length > 1 ? `${x.helping.length} requirements` : 'a requirement'} forward</p>
            {x.helping.map((l) => <p key={l.key} className="between"><button type="button" className="link" onClick={() => explore(l.key)}>{l.req.label}</button><span className="soft nums small">{progress(ctx, l)} so far</span></p>)}
            {x.helping.length > 1 && <p className="soft small">It may not count toward all of them. Adding it shows where it lands.</p>}</Answer>
          : <Answer icon={GraduationCap} tone="none"><p>Not needed for a specific requirement</p><p className="soft small">It can still add to your total credits.</p></Answer>}
        <Answer icon={bad.length ? CalendarX : { fits: CalendarCheck, clash: CalendarX, unknown: CircleHelp, none: CalendarDays }[x.fitTimes.state]} tone={bad.length ? 'bad' : ({ fits: 'good', clash: 'bad', unknown: 'warn', none: 'none' } as const)[x.fitTimes.state]}>
          <p className="strong">{bad.length ? `${bad.map((s) => s.code).join(' and ')} overlaps your timetable` : planned.length ? `In your ${term.name} timetable` : x.fitTimes.text}</p>
          <p className="soft small">{runsIn(uni, course)}.</p></Answer>
        <Answer icon={Clock} tone="none">{work ? <><p className="strong">{work.text} hours a week outside class</p><p className="soft small">From {work.from}. This term may differ.</p></> : <p>Workload unknown. No past syllabus or reviews yet.</p>}</Answer>
      </ul>
    </section>

    <section className="section"><header><h2>{term.name} sections</h2>{!uni.noSections && <span className="soft small">Read on {nice(uni.dataAsOf)}</span>}</header>
      {set.length > 0 && <div className="course-week"><MiniWeek profile={profile} sections={planned.length ? [...rest, ...set] : rest} ghost={planned.length ? [] : set} blocks={profile.blocks} bad={bad.map((s) => s.id)} tall={84} />
        <p className="small"><span className="soft">{planned.length ? 'Your week with' : 'Dashed: how it could fit with'}</span> {set.map((s) => `${s.code}, ${when(s)}`).join('; ')}</p></div>}
      {other.length > 0 && <div className="note bad"><div className="grow stack tight"><p className="strong">Switch to a set that fits</p>{other.slice(0, 3).map((o) => (
        <button key={o.sections.map((s) => s.id).join()} type="button" className="course-swap" onClick={() => change(setSections(code, o.sections.map((s) => s.id)), `${code} moved to ${o.sections.map((s) => s.code).join(' and ')}`)}>
          <span className="strong">{o.sections.map((s) => s.code).join(' and ')}</span><span className="small">{o.why}</span></button>))}</div></div>}
      <SectionPicker course={course} />
    </section>

    <Reviews course={course} />

    <section className="section"><h2>How you are graded</h2>
      {course.syllabus ? <>
        <div className="course-parts" aria-hidden="true">{course.syllabus.parts.map((p) => <i key={p.name} style={{ flexGrow: p.weight }} />)}</div>
        <ul className="course-weights">{course.syllabus.parts.map((p) => <li key={p.name}><span>{p.name}</span><span className="nums strong">{p.weight}%</span></li>)}</ul>
        <p className="soft small">From one {course.syllabus.from} syllabus. Your term may be marked differently.</p>
      </> : <p className="soft">No past syllabus yet, so the grading breakdown is unknown.</p>}
    </section>

    <Leads code={code} />

    <section className="section"><h2>Check the official pages</h2>
      <ul className="course-links">{[uni.links.catalogue, uni.links.sections, { name: uni.registrar.name, url: uni.registrar.url }, ...externalSources(uni)].map((l) => (
        <li key={l.name}><a href={l.url} target="_blank" rel="noreferrer">{l.name}<Icon as={ArrowUpRight} size={13} /><span className="sr"> opens in a new tab</span></a></li>))}</ul>
      <p className="soft small">Pathway doesn't register you: that happens in {uni.registrar.name}.</p>
    </section>
  </>
}

function Reviews({ course }: { course: Course }) {
  const { uni, ctx, term, go } = useUni()
  const [who, setWho] = useState('')
  const [all, setAll] = useState(false)
  const { rating } = facts(ctx, course)
  const list = reviewsFor(ctx, { course: course.code, ...(who && { instructor: who }) })
  const reviewed = new Set(reviewsFor(ctx, { course: course.code }).map((r) => r.instructor))
  const now = new Set(uni.sections.flatMap((s) => (s.course === course.code && s.term === term.id && s.status !== 'cancelled' && s.instructor) || []))
  const people = uni.instructors.filter((i) => now.has(i.id) || i.taught[course.code] || reviewed.has(i.id)).sort((a, b) => Number(now.has(b.id)) - Number(now.has(a.id)))
  const shown = list.filter((r) => r.text)
  return <section className="section"><header><h2>Professors and reviews</h2>{hasReviews(uni) && <Demo>Demo reviews</Demo>}</header>
    {people.length > 0 && <ul className="list">{people.map((i) => <li key={i.id} className="course-prof">
      <div className="grow"><button type="button" className="link" onClick={() => go({ prof: i.id })}>{i.name}</button>
        <p className="soft small">{now.has(i.id) ? `Teaches it in ${term.name}` : i.taught[course.code] ? `Taught it in ${i.taught[course.code].at(-1)}` : 'Taught it before'}</p></div>
      <ProfScore id={i.id} course={course.code} />
    </li>)}</ul>}
    {rating ? <>
      <Scale rows={[['Teaching', rating.overall], ['Clear', rating.clarity], ['Organized', rating.organization], ['Fair grading', rating.fairness], ['Difficulty', rating.difficulty]]} />
      <p className="soft small">Averages of {plural(rating.count, 'demo review')}, {rating.range}.{rating.few ? ' Too few to show a pattern.' : ` ${Math.round(rating.again * 100)}% would take it again.`} A high difficulty means hard, not badly taught.</p>
      {digest(rating).length > 0 && <ul className="course-digest">{digest(rating).map((d) => <li key={d}><Icon as={CircleCheck} size={14} />{d}</li>)}</ul>}
    </> : <p className="soft">{hasReviews(uni) ? 'No reviews of this course yet.' : 'Pathway has no ratings of its own yet. The links open each professor on Rate My Professors.'}</p>}
    <div className="row wrap">
      {reviewed.size > 1 && <select className="select course-who" aria-label="Show reviews about" value={who} onChange={(e) => setWho(e.target.value)}><option value="">Reviews about anyone</option>{people.filter((i) => reviewed.has(i.id)).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>}
      {people.length > 0 && <Menu trigger={<><Icon as={PenLine} />Write a review</>}><h3>Who taught you?</h3>{people.map((i) => <button key={i.id} type="button" onClick={() => go({ review: i.id })}>{i.name}</button>)}</Menu>}
    </div>
    {shown.length > 0 && <ul className="list">{(all ? shown : shown.slice(0, 2)).map((r) => <Quote key={r.id} review={r} />)}</ul>}
    {shown.length > 2 && !all && <button type="button" className="btn course-all" onClick={() => setAll(true)}>Show all {shown.length} written reviews</button>}
  </section>
}

const Quote = ({ review: r }: { review: Review }) => {
  const { uni } = useUni()
  return <li className="course-quote">
    <p className="row wrap"><span className="nums strong">{r.overall} of 5</span><span className="soft small">Difficulty {r.difficulty} of 5</span><span className="grow" />{r.source === 'mine' ? <Tag>Yours, only you see it</Tag> : <Demo />}</p>
    <p>{r.text}</p><p className="soft small">{profOf(uni, r.instructor)?.name}, {r.term}</p>
  </li>
}

function Leads({ code }: { code: string }) {
  const { uni, ctx, go } = useUni()
  const { needs, unlocks } = chain(uni, code)
  const row = (c: string) => {
    const course = courseOf(uni, c)
    return course && <li key={c}><button type="button" className="item" onClick={() => go({ course: c })}><span className="grow"><span className="code">{c}</span> <span>{course.title}</span></span><FitTag fit={facts(ctx, course).fit} /></button></li>
  }
  if (!needs.length && !unlocks.length) return null
  return <section className="section"><h2>What comes before and after</h2>
    {needs.length > 0 && <><h3 className="soft small">Named in its prerequisites</h3><ul className="list">{needs.map(row)}</ul></>}
    {unlocks.length > 0 && <><h3 className="soft small">It helps you get into</h3><ul className="list">{unlocks.map(row)}</ul></>}
  </section>
}
