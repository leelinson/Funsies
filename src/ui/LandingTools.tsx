'use client'
import { Check as CheckIcon, Search } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { listed } from '../domain/audit'
import { discover, parseIntent } from '../domain/discover'
import { applySections, choose, planCourse } from '../domain/edit'
import { check, clock, generate, running, siblings, when } from '../domain/timetable'
import type { Filters } from '../domain/discover'
import type { Day, Prefs } from '../domain/types'
import { Cover } from './CourseTile'
import { FitTag, Icon, MiniWeek, SectionFit, Tag } from './kit'
import { type Demo } from './LandingDemo'
import { RatingsLink } from './parts'
import { credits, hue, plural, profOf } from './store'

const EXAMPLES = {
  uoft: ['My remaining breadth requirements', 'Economics with no Friday classes', 'No prerequisites, nothing before 10'],
  nyu: ['My remaining core requirements', 'Finance courses I can take', '300-level psychology'],
  purdue: ['My remaining core requirements', 'Economics with no Friday classes', 'No prerequisites, nothing before 10'],
}

/** The real search over the whole catalogue, with how the words were read. */
export function LandingSearch({ demo, onMore }: { demo: Demo; onMore: (f: Filters) => void }) {
  const { uni, ctx } = demo
  const examples = EXAMPLES[uni.id]
  const [text, setText] = useState(examples[0])
  const query = useDeferredValue(text)
  const { read, results, filters } = useMemo(() => {
    const { filters, read } = parseIntent(ctx, query)
    return { read, filters, results: discover(ctx, filters).results.filter((x) => x.fit.status !== 'taken' && !x.planned) }
  }, [ctx, query])
  return (
    <section aria-labelledby="landing-search">
      <h2 id="landing-search" className="sr">Search courses</h2>
      <div className="landing-search">
        <label className="landing-ask"><Icon as={Search} size={20} /><span className="sr">Describe a course</span>
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Try: art courses in the afternoon" /></label>
        <div className="pills" role="group" aria-label="Example searches">{examples.map((x) => <button key={x} type="button" className="pill" aria-pressed={text === x} onClick={() => setText(x)}>{x}</button>)}</div>
        <p className="landing-read small" role="status">{read.map((r) => <b key={r}>{r}</b>)}<span className="soft">{plural(results.length, 'course')}</span></p>
        <ul className="tiles landing-results">{results.slice(0, 4).map((x) => (
          <li key={x.course.code} className={`tile landing-result ${hue(ctx.profile, x.course.code)}`}>
            <Cover code={x.course.code} sections={x.fitTimes.sets ?? []} />
            <div className="tile-text"><h3>{x.course.title}</h3><p className="small soft">{credits(uni, x.course.credits)}</p>
              <ul className="small">{x.reasons.slice(0, 2).map((r) => <li key={r}><Icon as={CheckIcon} size={14} />{r}</li>)}</ul></div>
            <FitTag fit={x.fit} />
          </li>
        ))}</ul>
        {results.length
          ? <button type="button" className="btn" onClick={() => onMore(filters)}>{results.length > 4 ? `See all ${results.length}` : 'Open this search'}</button>
          : <p className="soft">No matches. Try fewer conditions.</p>}
      </div>
    </section>
  )
}

/** Two people who teach the same course this term, with the sections each of them has. */
export function LandingProfs({ demo }: { demo: Demo }) {
  const { uni, ctx, profile, term } = demo
  const options = useMemo(() => uni.courses.flatMap((course) => {
    const people = [...new Set(siblings(uni, course.code, term.id).filter((s) => s.status !== 'cancelled').flatMap((s) => s.instructor ?? []))]
    return people.length > 1 && !profile.attempts.some((a) => a.code === course.code) ? [{ course, people: people.slice(0, 2) }] : []
  }), [uni, term, profile.attempts])
  const [code, setCode] = useState(demo.start.course)
  const { course, people } = options.find((o) => o.course.code === code) ?? options[0] ?? {}
  if (!course) return null
  const planned = profile.plan.find((p) => p.code === course.code)
  return (
    <section aria-labelledby="landing-profs">
      <h2 id="landing-profs" className="sr">Compare professors</h2>
      <div>
        {uni.id === 'nyu' && <p className="soft landing-note">Computer science and journalism only. NYU names no professors for other classes on its public pages.</p>}
        <div className="landing-versus-top">
          <label className="field"><span>Course</span><select className="select" value={course.code} onChange={(e) => setCode(e.target.value)}>{options.map((o) => <option key={o.course.code} value={o.course.code}>{o.course.code} {o.course.title}</option>)}</select></label>
        </div>
        <table className="landing-versus">
          <caption className="sr">Professors teaching {course.code} in {term.name}</caption>
          <thead><tr><td />{people.map((id) => <th key={id} scope="col"><span className="landing-prof">{profOf(uni, id)!.name}</span><RatingsLink uni={uni} name={profOf(uni, id)!.name} /></th>)}</tr></thead>
          <tbody>
            <tr><th scope="row">Lectures in {term.name}</th>{people.map((id) => <td key={id}><div className="stack">{siblings(uni, course.code, term.id).filter((s) => s.instructor === id && s.status !== 'cancelled').map((s) => {
              const fit = check(ctx, s, running(uni, profile, term.id, course.code))
              const on = !!planned?.sections.includes(s.id)
              return <div key={s.id} className="landing-slot"><p className="small"><span className="strong">{s.code}</span> {when(s)}</p>
                <SectionFit fit={fit} />
                <button type="button" className="btn" aria-pressed={on} onClick={() => { const { edit, say } = choose(ctx, s); demo.edit(edit, say) }}>{on ? 'In the plan' : 'Choose'}<span className="sr"> {s.code} with {profOf(uni, id)!.name}</span></button></div>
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
  }, [uni, ctx, profile, wishes])
  const current = ctx.profile.plan.filter((p) => p.term === term.id).flatMap((p) => p.sections)
  return (
    <section className="landing-weeks" aria-labelledby="landing-weeks">
      <header><h2 id="landing-weeks" className="sr">Compare timetables</h2>
        <div className="stack tight" role="group" aria-label="What matters to you">{WISHES.map((w) => <label key={w.id} className="check"><input type="checkbox" checked={on.includes(w.id)} onChange={(e) => setOn(e.target.checked ? [...on, w.id] : on.filter((x) => x !== w.id))} />{w.label}</label>)}</div>
      </header>
      <div>
        {result.schedules.length ? <ul className="landing-options">{result.schedules.slice(0, 3).map((s, i) => {
          const ids = s.sections.map((x) => x.id)
          const mine = ids.length === current.length && ids.every((x) => current.includes(x))
          const { days, earliest, latest } = s.metrics
          return <li key={i}>
            <MiniWeek profile={profile} sections={s.sections} tall={190} />
            <h3>{title(s.name)}</h3>
            <p className="small">{plural(days, 'day')} on campus{earliest !== null && `, ${clock(earliest)} to ${clock(latest!)}`}</p>
            {s.sections.filter((x) => x.meetings === 'async').map((x) => <p key={x.id} className="small">{x.course} is online, with no set time</p>)}
            {s.misses.length ? s.misses.slice(0, 2).map((m) => <Tag key={m} tone="warn">{m}</Tag>) : <Tag tone="good">{wishes.length ? 'Meets everything you asked' : 'No conflicts'}</Tag>}
            <button type="button" className="btn" aria-pressed={mine} onClick={() => demo.edit((p) => applySections(term.id, ids, uni)({ ...p, plan: profile.plan }), 'New week chosen')}>{mine ? 'Chosen' : 'Use this week'}<span className="sr">, {title(s.name)}</span></button>
          </li>
        })}</ul> : <div className="empty"><h3>No Week Fits All of That</h3>{result.problems.map((p) => <p key={p}>{p}</p>)}</div>}
      </div>
    </section>
  )
}
