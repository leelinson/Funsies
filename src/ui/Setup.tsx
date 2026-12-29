'use client'
import { Check as CheckIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { universities } from '../data'
import { left, listed, specific } from '../domain/audit'
import { suggest } from '../domain/discover'
import { project } from '../domain/roadmap'
import type { Program } from '../domain/types'
import { Empty, Icon, Meter, MeterKey, Modal, Tag } from './kit'
import { AddCourse } from './parts'
import { ProgramPicker } from './ProgramPicker'
import { SetupHistory } from './SetupHistory'
import { blank, credits, num, plural, sampleProfile, unchecked, useUni } from './store'
import './Setup.css'

const STEPS = [
  { id: 'degree', name: 'Degree', title: 'Which school are you in?', text: 'This decides which rules apply to you. You can change it at any time.' },
  { id: 'programs', name: 'Programs', title: 'What are you studying?', text: 'Pick everything you are in or thinking about. Courses can count for more than one.' },
  { id: 'courses', name: 'Courses', title: 'What have you taken so far?', text: 'Include what you are taking now. Pathway uses it to count credits and check prerequisites.' },
  { id: 'pace', name: 'Your plan', title: 'Here is where you stand', text: 'Set how much you like to take in a term, then start with a course that moves you forward.' },
] as const

/** New students get four short steps. After that the same pieces sit on one page as settings. */
export function Setup() {
  const { uni, profile, route, go } = useUni()
  const empty = !profile.degree && !profile.programs.length && !profile.attempts.length && !profile.plan.length
  useEffect(() => { if (!route.tab && empty) go({ tab: 'degree' }, true) }, [route.tab, uni.id]) // Only on arrival, so clearing a field never moves the page.
  const at = STEPS.findIndex((s) => s.id === route.tab)
  return at < 0 ? <Details key={uni.id} /> : <Guide key={uni.id} at={at} />
}

function Guide({ at }: { at: number }) {
  const { uni, profile, go, open } = useUni()
  const step = STEPS[at]
  const [reviewing, setReviewing] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  const first = useRef(true)
  useEffect(() => { if (first.current) first.current = false; else title.current?.focus({ preventScroll: true }) }, [at])
  // Programs belong to a school, so there is nothing to ask an undecided student there.
  const skip = (i: number) => STEPS[i]?.id === 'programs' && !profile.degree
  const to = (by: 1 | -1) => at + by + (skip(at + by) ? by : 0)
  const blankStep = { degree: !profile.degree, programs: !profile.programs.length, courses: !profile.attempts.length, pace: false }[step.id]
  return (
    <div className="page setup">
      <nav aria-label="Setup steps"><ol className="setup-steps">{STEPS.map((s, i) => (
        <li key={s.id}><button type="button" aria-current={i === at ? 'step' : undefined} disabled={skip(i)} onClick={() => go({ tab: s.id })}>
          <b aria-hidden="true">{i < at && !skip(i) ? <Icon as={CheckIcon} size={13} /> : i + 1}</b>{s.name}</button></li>
      ))}</ol></nav>
      <div className="columns setup-columns">
        <div className="stack loose">
          <header className="setup-head"><h1 ref={title} tabIndex={-1}>{step.title}</h1><p className="soft">{step.text}</p></header>
          {step.id === 'degree' && <DegreeChoice />}
          {step.id === 'programs' && <ProgramChoice />}
          {step.id === 'courses' && <SetupHistory onReview={setReviewing} />}
          {step.id === 'pace' && <><Pace /><Next /></>}
          {/* A pasted list is not saved until it is added, so nothing here may skip past it. */}
          {!(reviewing && step.id === 'courses') && <footer className="setup-foot">
            {at > 0 && <button type="button" className="btn big" onClick={() => go({ tab: STEPS[to(-1)].id })}>Back</button>}
            {at < 3 ? <button type="button" className={`btn big${blankStep ? '' : ' primary'}`} onClick={() => go({ tab: STEPS[to(1)].id })}>{blankStep ? (step.id === 'degree' ? 'I have not decided yet' : 'Skip this for now') : 'Continue'}</button>
              : <button type="button" className="btn primary big" onClick={() => open('overview')}>Go to my overview</button>}
            {at < 3 && <button type="button" className="btn plain big" onClick={() => open('explore')}>Leave setup and browse courses</button>}
          </footer>}
        </div>
        <aside className="setup-aside" aria-label="What Pathway knows so far"><Standing />
          <p className="small soft">Saved in this browser only. Pathway never asks for your {uni.short} password, so do not enter it anywhere here.</p></aside>
      </div>
    </div>
  )
}

/** The payoff of each answer, updated as it is given. */
function Standing() {
  const { uni, profile, audit, degree, ctx } = useUni()
  if (!audit || !degree) return <div className="stack"><h2>What you get</h2><p className="soft">Choose a school and this becomes your degree: what is finished, what is left and when you could graduate.</p></div>
  const open = audit.lines.filter((l) => specific(l) && l.status === 'outstanding')
  const plan = project(ctx)
  const line = { need: audit.total, done: audit.earned, now: audit.now, planned: audit.planned }
  return <div className="stack" role="status">
    <h2>{degree.name}</h2>
    {!!audit.total && <><p className="between"><span className="soft">Credits</span><span className="nums">{num(uni, audit.earned + audit.now + audit.planned)} of {credits(uni, audit.total)}</span></p><Meter line={line} /><MeterKey uni={uni} line={line} /></>}
    <div><h3>{open.length ? `${plural(open.length, 'requirement')} still open` : degree.listed ? unchecked(degree.school) : 'Every requirement we can check is covered'}</h3>
      <ul className="setup-open">{open.slice(0, 5).map((l) => <li key={l.key} className="between"><span>{l.req.label}<span className="small soft setup-sub">{l.group}</span></span><span className="small soft nums">{l.unit === 'credits' ? credits(uni, left(l)) : plural(left(l), 'area')} left</span></li>)}</ul>
      {open.length > 5 && <p className="small soft">And {open.length - 5} more.</p>}</div>
    {plan && !!profile.attempts.length && <p>{plan.text}</p>}
  </div>
}

function DegreeChoice() {
  const { uni, profile, change } = useUni()
  const pick = (id: string | null) => {
    const kept = profile.programs.filter((x) => uni.programs.find((p) => p.id === x)!.schools.includes(id ?? ''))
    const lost = profile.programs.length - kept.length
    change((p) => ({ ...p, degree: id, programs: kept }), lost ? `${plural(lost, 'program')} removed, because ${lost === 1 ? 'it belongs' : 'they belong'} to another school` : undefined)
  }
  const others = uni.degrees.filter((d) => d.listed && uni.programs.some((p) => p.schools.includes(d.id)))
  const other = others.find((d) => d.id === profile.degree)?.id ?? ''
  return <div className="stack">
    <fieldset className="picker"><legend className="sr">School</legend>
      {uni.degrees.filter((d) => !d.listed).map((d) => <div key={d.id} className={`option${profile.degree === d.id ? ' on' : ''}`}><label>
        <input type="radio" name="setup-degree" checked={profile.degree === d.id} onChange={() => pick(d.id)} />
        <span className="stack tight"><span className="strong">{d.school}</span><span className="soft">{d.name}. Programs include {listed(uni.programs.filter((p) => p.schools.includes(d.id)).sort((a, b) => a.schools.length - b.schools.length).map((p) => p.name).slice(0, 3))}.</span></span>
      </label></div>)}
      <div className={`option${other ? ' on' : ''}`}><label className="field setup-other"><span className="strong">Another {uni.short} school</span>
        <select className="select" value={other} onChange={(e) => pick(e.target.value || null)}><option value="">Choose a school</option>
          {others.map((d) => <option key={d.id} value={d.id}>{d.school}</option>)}</select>
        <span className="soft">Pathway has its programs, courses and class times. It does not check its degree rules yet.</span></label></div>
      <div className={`option${profile.degree ? '' : ' on'}`}><label><input type="radio" name="setup-degree" checked={!profile.degree} onChange={() => pick(null)} />
        <span className="stack tight"><span className="strong">Not decided</span><span className="soft">You can still search courses, compare professors and build a timetable.</span></span></label></div>
    </fieldset>
  </div>
}

function ProgramChoice() {
  const { uni, profile, degree, audit, change } = useUni()
  if (!degree) return <Empty title="Choose a school first"><p>Programs depend on the school you are in.</p></Empty>
  const flip = (p: Program) => {
    const on = profile.programs.includes(p.id)
    change((x) => ({ ...x, programs: on ? x.programs.filter((id) => id !== p.id) : [...x.programs, p.id] }))
  }
  const mix = audit?.warnings.find((w) => w.id.startsWith('mix:'))
  return <div className="stack loose">
    <div className="stack tight" role="status">
      {degree.listed ? <p>Pathway lists the programs of {degree.school} and links to their official pages. It does not check their rules, so it can&apos;t say how far along you are.</p> : <><p><span className="strong">{degree.school} accepts</span> {degree.combinations.map((c) => c.label.toLowerCase()).join(', or ')}.</p>
      {!profile.programs.length ? <p className="small soft">Not sure yet? Pick the closest one and compare others later under Degree.</p> : mix ? <Tag tone={mix.id === 'mix:short' ? 'info' : 'warn'}>{mix.text}</Tag> : <Tag tone="good">Your mix makes up a full degree</Tag>}</>}
    </div>
    <ProgramPicker degree={degree.id} value={profile.programs} onFlip={flip} />
  </div>
}

function Pace() {
  const { uni, profile, change, ctx } = useUni()
  const size = { uoft: 0.5, nyu: 4, purdue: 3 }[uni.id]
  const [min, step] = [size * 2, { uoft: 0.5, nyu: 2, purdue: 1 }[uni.id]]
  const plan = project(ctx)
  const set = (pace: number) => change((p) => ({ ...p, pace }))
  return <section className="section" aria-labelledby="setup-pace">
    <header><h2 id="setup-pace">Credits in a usual term</h2><output className="nums strong" htmlFor="setup-range">{credits(uni, profile.pace)}, about {plural(Math.round(profile.pace / size), 'course')}</output></header>
    <input id="setup-range" type="range" aria-labelledby="setup-pace" aria-valuetext={credits(uni, profile.pace)} min={min} max={uni.load.max} step={step} value={profile.pace} onChange={(e) => set(Number(e.target.value))} />
    <div className="between small soft"><span>{credits(uni, min)}</span><span>Most without permission: {credits(uni, uni.load.max)}</span></div>
    {plan ? <><p className="strong" role="status">{plan.text}</p>{plan.caveats[0] && <p className="small soft">{plan.caveats[0]}</p>}</> : <p className="soft">Choose a school to see when you could finish.</p>}
  </section>
}

/** Something useful to do before leaving setup. */
function Next() {
  const { uni, ctx, term, go } = useUni()
  const found = suggest(ctx, 3)
  // Added courses drop out of the suggestions, so keep the ones first shown.
  const [codes] = useState(() => found.map((f) => ({ course: f.course, why: f.reasons })))
  return !!codes.length && <section className="section" aria-labelledby="setup-next">
    <header><h2 id="setup-next">Good next courses for {term.name}</h2></header>
    <ul className="list">{codes.map(({ course, why }) => <li key={course.code} className="item setup-next">
      <span className="grow"><button type="button" className="link" onClick={() => go({ course: course.code })}>{course.code} {course.title}</button><span className="small soft setup-sub">{why.slice(0, 2).join('. ') || course.about}</span></span>
      <AddCourse course={course} /></li>)}</ul>
    <p className="small soft">Courses from {uni.links.catalogue.name}. Adding one puts it in your plan, not in your real registration.</p>
  </section>
}

function Details() {
  const { uni, profile, enter, change, go, open } = useUni()
  const [ask, setAsk] = useState<'clear' | 'sample' | null>(null)
  const part = (id: string, title: string, text: ReactNode, body: ReactNode) => (
    <section className="setup-part" aria-labelledby={`setup-${id}`}><header><h2 id={`setup-${id}`}>{title}</h2><p className="small soft">{text}</p></header><div>{body}</div></section>
  )
  const had = listed([plural(profile.attempts.length, 'course') + ' on your record', plural(profile.plan.length, 'planned course'), plural(profile.saved.length, 'saved course')])
  return (
    <div className="page setup">
      <header className="page-head"><div><h1>Your details</h1><p>Everything Pathway knows about you at {uni.name}. Changes apply everywhere at once.</p></div></header>
      <div>
        {part('uni', 'University', 'Each university keeps its own plan. Switching deletes nothing.', <fieldset className="stack tight"><legend className="sr">University</legend>{universities.map((u) => <label key={u.id} className="check"><input type="radio" name="setup-uni" checked={u.id === uni.id} onChange={() => { enter(u.id); open('setup') }} />{u.name}</label>)}</fieldset>)}
        {part('degree', 'School and degree', 'Decides which rules apply.', <DegreeChoice />)}
        {part('programs', 'Programs', 'Every requirement comes from these.', <ProgramChoice />)}
        {part('courses', 'Course history', 'Used for credits and prerequisites.', <SetupHistory />)}
        {part('speed', 'Pace', 'Only used to estimate when you could finish.', <Pace />)}
        {part('data', 'Your data', 'Kept in this browser and sent nowhere. Clearing your browser data removes it.', <div className="row wrap">
          <button type="button" className="btn" onClick={() => setAsk('sample')}>Load the sample student</button>
          <button type="button" className="btn danger" onClick={() => setAsk('clear')}>Start over</button></div>)}
      </div>
      {ask && <Modal width={460} label={ask === 'clear' ? 'Start over' : 'Load the sample student'} title={ask === 'clear' ? `Start over at ${uni.short}?` : 'Replace your details with the sample?'} onClose={() => setAsk(null)}
        footer={<><button type="button" className="btn danger" onClick={() => {
          change(() => (ask === 'clear' ? blank(uni) : sampleProfile(uni)), ask === 'clear' ? `${uni.short} details cleared` : 'Sample student loaded')
          setAsk(null)
          if (ask === 'clear') go({ tab: 'degree' })
        }}>{ask === 'clear' ? 'Clear my details' : 'Replace with the sample'}</button><button type="button" className="btn" onClick={() => setAsk(null)}>Keep my details</button></>}>
        <p>This removes your programs, {had}, along with your timetables for {uni.name}. Your other university is not touched. You can undo it for a few seconds afterwards.</p>
      </Modal>}
    </div>
  )
}
