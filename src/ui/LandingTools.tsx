'use client'
import { Check as CheckIcon, Search } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { listed } from '../domain/audit'
import { discover, parseIntent } from '../domain/discover'
import { applySections, planCourse } from '../domain/edit'
import { digest, hasReviews, reviewsFor, summarise } from '../domain/reviews'
import { check, clashes, clock, generate, running, siblings, when } from '../domain/timetable'
import type { Filters } from '../domain/discover'
import type { Day, Prefs } from '../domain/types'
import { Demo as DemoTag, FitTag, Icon, MiniWeek, Score, Tag } from './kit'
import { fullSet, type Demo } from './LandingDemo'
import { RatingsLink } from './parts'
import { credits, plural, profOf } from './store'

const EXAMPLES = {
  uoft: ['Interesting electives without prerequisites', 'Courses that satisfy my remaining breadth requirements', 'Economics courses with no Friday classes', 'Highly rated professors that fit my timetable', 'Manageable workload, nothing before 10'],
  nyu: ['Interesting electives without prerequisites', 'Courses that satisfy my remaining core requirements', 'Finance courses with no Friday classes', 'Highly rated professors that fit my timetable', 'Manageable workload, nothing before 10'],
}

/** The real search over the sample catalogue, with how the words were read. */
export function LandingSearch({ demo, onMore }: { demo: Demo; onMore: (f: Filters) => void }) {
  const { uni, ctx } = demo
  const examples = EXAMPLES[uni.id].filter((x) => hasReviews(uni) || !x.startsWith('Highly rated'))
  const [text, setText] = useState(examples[1])
  const query = useDeferredValue(text)
  const { read, results, filters } = useMemo(() => {
    const { filters, read } = parseIntent(ctx, query)
    return { read, filters, results: discover(ctx, filters).results.filter((x) => x.fit.status !== 'taken' && !x.planned) }
  }, [ctx, query])
  return (
    <section className="landing-part" id="search" aria-labelledby="landing-search">
      <header><h2 id="landing-search">Ask for a course the way you would ask a friend</h2>
        <p>Pathway reads the sentence, shows you how it understood it, and says why each result is worth a look.</p></header>
      <div className="landing-search">
        <label className="landing-ask"><Icon as={Search} size={20} /><span className="sr">Describe a course</span>
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Try: art courses in the afternoon" /></label>
        <div className="pills" role="group" aria-label="Example searches">{examples.map((x) => <button key={x} type="button" className="pill" aria-pressed={text === x} onClick={() => setText(x)}>{x}</button>)}</div>
        <p className="landing-read small" role="status">{read.length ? <>Read as {read.map((r) => <b key={r}>{r}</b>)}</> : text.trim() ? 'Searching codes, titles and topics' : 'All courses, most useful first'}<span className="soft">{plural(results.length, 'course')}</span></p>
        <ul className="list landing-results">{results.slice(0, 4).map((x) => (
          <li key={x.course.code} className="landing-result">
            <div><p><span className="code">{x.course.code}</span> <span className="strong">{x.course.title}</span></p><p className="small soft">{x.course.about}</p></div>
            <ul className="small">{x.reasons.map((r) => <li key={r}><Icon as={CheckIcon} size={13} />{r}</li>)}</ul>
            <div className="landing-result-end"><FitTag fit={x.fit} /><span className="small soft">{credits(uni, x.course.credits)}</span></div>
          </li>
        ))}</ul>
        {results.length
          ? <button type="button" className="btn" onClick={() => onMore(filters)}>{results.length > 4 ? `See all ${results.length} in Pathway` : 'Open this search in Pathway'}</button>
          : <p className="soft">Nothing in the sample catalogue matches. Try fewer conditions, or one of the examples.</p>}
      </div>
    </section>
  )
}

const ROWS = [['Teaching', 'overall'], ['Clear explanations', 'clarity'], ['Lecture organization', 'organization'], ['Fair grading', 'fairness'], ['Difficulty', 'difficulty']] as const

/** Two people who teach the same course this term, with the sections each of them has. */
export function LandingProfs({ demo }: { demo: Demo }) {
  const { uni, ctx, base, profile, term } = demo
  const options = useMemo(() => uni.courses.flatMap((course) => {
    const rated = [...new Set(siblings(uni, course.code, term.id).filter((s) => s.status !== 'cancelled').flatMap((s) => s.instructor ?? []))]
      .flatMap((id) => { const of = summarise(reviewsFor(base, { instructor: id })); return of || !hasReviews(uni) ? [{ id, of }] : [] })
    return rated.length > 1 && !profile.attempts.some((a) => a.code === course.code) ? [{ course, rated: rated.sort((a, b) => (b.of?.count ?? 0) - (a.of?.count ?? 0)).slice(0, 2) }] : []
  }), [uni, term, base, profile.attempts])
  const [code, setCode] = useState(demo.start.course)
  const { course, rated } = options.find((o) => o.course.code === code) ?? options[0] ?? {}
  if (!course) return null
  const planned = profile.plan.find((p) => p.code === course.code)
  return (
    <section className="landing-part" id="professors" aria-labelledby="landing-profs">
      <header><h2 id="landing-profs">Same course, different professor</h2>
        <p>Compare who teaches it before you pick a time.{hasReviews(uni) && ' Difficulty is shown on its own, because a hard course is not a badly taught one.'}</p></header>
      <div>
        <div className="landing-versus-top">
          <label className="field"><span>Course</span><select className="select" value={course.code} onChange={(e) => setCode(e.target.value)}>{options.map((o) => <option key={o.course.code} value={o.course.code}>{o.course.code} {o.course.title}</option>)}</select></label>
          <p className="small soft">{hasReviews(uni) ? <><DemoTag>Demo reviews</DemoTag> Every rating here is invented. For real opinions, Pathway links to Rate My Professors and does not copy it.</> : 'Ratings open on Rate My Professors. Pathway does not copy them.'}</p>
        </div>
        <table className="landing-versus">
          <caption className="sr">Professors teaching {course.code} in {term.name}</caption>
          <thead><tr><td />{rated.map(({ id, of }) => <th key={id} scope="col"><span className="landing-prof">{profOf(uni, id)!.name}</span>{of ? <Score of={of} /> : <RatingsLink uni={uni} name={profOf(uni, id)!.name} />}</th>)}</tr></thead>
          <tbody>
            {hasReviews(uni) && <>{ROWS.map(([label, key]) => {
              return <tr key={key}><th scope="row">{label}{key === 'difficulty' && <small>5 is hardest</small>}</th>{rated.map(({ id, of }) => {
                const v = of![key]
                return <td key={id}>{v === null ? <span className="soft">No answers</span> : <span className="landing-bar-cell"><i className={key === 'difficulty' ? 'hard' : undefined} style={{ width: `calc((100% - 38px) * ${v / 5})` }} aria-hidden="true" /><b className="nums">{v.toFixed(1)}</b></span>}</td>
              })}</tr>
            })}
            <tr><th scope="row">Work outside class</th>{rated.map(({ id, of }) => <td key={id}>{of!.hours === null ? <span className="soft">No answers</span> : `About ${of!.hours.toFixed(0)} hours a week`}</td>)}</tr>
            <tr><th scope="row">What comes up</th>{rated.map(({ id, of }) => <td key={id} className="small">{of!.few ? <Tag tone="warn">Only {of!.count} reviews, too few for a pattern</Tag> : digest(of!).slice(0, 3).map((d) => <p key={d}>{d}</p>)}</td>)}</tr></>}
            <tr><th scope="row">Lectures in {term.name}</th>{rated.map(({ id }) => <td key={id}><div className="stack">{siblings(uni, course.code, term.id).filter((s) => s.instructor === id && s.status !== 'cancelled').map((s) => {
              const fit = check(ctx, s, running(uni, profile, term.id, course.code))
              const on = !!planned?.sections.includes(s.id)
              return <div key={s.id} className="landing-slot"><p className="small"><span className="strong">{s.code}</span> {when(s)}</p>
                {clashes(fit) ? <Tag tone="bad">Conflict</Tag> : fit.unknown ? <Tag tone="warn">Time not set</Tag> : fit.tight.length ? <Tag tone="warn">Rushed walk</Tag> : <Tag tone="good">Fits the week above</Tag>}
                <button type="button" className="btn" aria-pressed={on} onClick={() => { const set = fullSet(ctx, s); demo.edit(planCourse(course.code, term.id, set.map((x) => x.id)), `${course.code} planned with ${set.map((x) => x.code).join(' and ')}`) }}>{on ? 'In the plan' : 'Choose'}<span className="sr"> {s.code} with {profOf(uni, id)!.name}</span></button></div>
            })}</div></td>)}</tr>
          </tbody>
        </table>
      </div>
    </section>
  )
}

const WISHES = [
  { id: 'friday', label: 'No Friday classes', prefs: { daysOff: [5] as Day[] } },
  { id: 'late', label: 'Nothing before 10', prefs: { notBefore: 600 } },
  { id: 'early', label: 'Done by 5', prefs: { notAfter: 1020 } },
  { id: 'gaps', label: 'No long gaps', prefs: { maxGap: 120 } },
] satisfies { id: string; label: string; prefs: Partial<Prefs> }[]

/** A week can win on everything at once; two reasons are enough to tell it apart. */
const title = (name: string) => listed(name.split(', ').slice(0, 2))

/** The real generator, run on whatever is planned in the preview. */
export function LandingWeeks({ demo }: { demo: Demo }) {
  const { uni, ctx, term, start } = demo
  const [on, setOn] = useState<string[]>([])
  const wishes = useDeferredValue(on)
  /** The planned courses, plus the one the preview opens with while it is still undecided. */
  const profile = useMemo(() => (ctx.profile.plan.some((p) => p.code === start.course) ? ctx.profile : planCourse(start.course, term.id)(ctx.profile)), [ctx, start, term])
  const result = useMemo(() => {
    const prefs = WISHES.filter((w) => wishes.includes(w.id)).reduce<Prefs>((p, w) => ({ ...p, ...w.prefs }), ctx.profile.prefs)
    return generate({ ...ctx, profile: { ...profile, prefs } }, { limit: 1500 })
  }, [ctx, profile, wishes])
  const current = ctx.profile.plan.filter((p) => p.term === term.id).flatMap((p) => p.sections)
  return (
    <section className="landing-part landing-weeks" id="timetable" aria-labelledby="landing-weeks">
      <header><h2 id="landing-weeks">Compare the weeks you could have</h2>
        <p>These come from the published sections of {listed(profile.plan.map((p) => p.code))}. Say what matters and the options change.</p>
        <div className="stack tight" role="group" aria-label="What matters to you">{WISHES.map((w) => <label key={w.id} className="check"><input type="checkbox" checked={on.includes(w.id)} onChange={(e) => setOn(e.target.checked ? [...on, w.id] : on.filter((x) => x !== w.id))} />{w.label}</label>)}</div>
      </header>
      <div>
        {result.schedules.length ? <ul className="landing-options">{result.schedules.slice(0, 3).map((s, i) => {
          const ids = s.sections.map((x) => x.id)
          const mine = ids.length === current.length && ids.every((x) => current.includes(x))
          const { days, earliest, latest, gaps } = s.metrics
          return <li key={i}>
            <MiniWeek profile={profile} sections={s.sections} tall={190} />
            <h3>{title(s.name)}</h3>
            <p className="small">{plural(days, 'day')} on campus{earliest !== null && `, ${clock(earliest)} to ${clock(latest!)}`}</p>
            <p className="small soft">{gaps ? `${Math.round(gaps / 30) / 2} hours between classes a week` : 'No gaps between classes'}</p>
            {s.sections.filter((x) => x.meetings === 'async').map((x) => <p key={x.id} className="small">{x.course} is online, with no set time</p>)}
            {s.misses.length ? s.misses.slice(0, 2).map((m) => <Tag key={m} tone="warn">{m}</Tag>) : <Tag tone="good">{wishes.length ? 'Meets everything you asked' : 'No conflicts'}</Tag>}
            <button type="button" className="btn" aria-pressed={mine} onClick={() => demo.edit((p) => applySections(term.id, ids, uni)({ ...p, plan: profile.plan }), 'New week chosen')}>{mine ? 'Showing above' : 'Use this week'}<span className="sr">, {title(s.name)}</span></button>
          </li>
        })}</ul> : <div className="empty"><h3>No week fits all of that</h3>{result.problems.map((p) => <p key={p}>{p}</p>)}</div>}
      </div>
    </section>
  )
}
