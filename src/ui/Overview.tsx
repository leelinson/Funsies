'use client'
import { ArrowUpRight, ChevronDown, ChevronRight, CircleCheck } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { helps, left, type Line } from '../domain/audit'
import { NO_FILTERS, discover, encode, facts, suggest } from '../domain/discover'
import { offering, project, type Projection } from '../domain/roadmap'
import { check, clashes, clock, measure, running, when } from '../domain/timetable'
import type { Course } from '../domain/types'
import { Empty, FitTag, Fold, Icon, Menu, Meter, MiniWeek, Note, StatusTag, Tag } from './kit'
import { issuesOf, needs, pathOf, type Issue } from './OverviewFacts'
import { AddCourse, Code, SaveCourse, NoSections } from './parts'
import { courseOf, credits, num, plural, sampleProfile, useUni, type Route } from './store'
import './Overview.css'

const SHOWN = 5

/** When a button removes its own row, keyboard users continue from the heading instead of the top of the page. */
export function useKeepFocus(rows: number) {
  const heading = useRef<HTMLHeadingElement>(null)
  const before = useRef(rows)
  useEffect(() => {
    if (rows < before.current && document.activeElement === document.body) heading.current?.focus({ preventScroll: true })
    before.current = rows
  }, [rows])
  return heading
}

export function Overview() {
  const { ctx, audit } = useUni()
  const projection = useMemo(() => project(ctx), [ctx])
  const issues = useMemo(() => issuesOf(ctx), [ctx])
  return <div className="page">
    {audit ? <Track projection={projection} issues={issues} /> : <Begin />}
    <div className="columns">
      <div className="stack overview-main">
        {audit && <Needs />}
        <NextCourses />
      </div>
      <div className="stack overview-side">
        <Issues list={issues} />
        <Week />
      </div>
    </div>
  </div>
}

function Begin() {
  const { uni, change, open } = useUni()
  return <header className="page-head overview-begin">
    <div>
      <h1>Tell Pathway what you study</h1>
      <p>Add your degree and the courses you have taken. This page then shows what you still need, which courses to take next and when you could finish.</p>
    </div>
    <div className="row wrap">
      <button type="button" className="btn primary" onClick={() => open('setup')}>Add your degree</button>
      <button type="button" className="btn" onClick={() => change(() => sampleProfile(uni), 'Sample student loaded')}>Try a sample student</button>
    </div>
  </header>
}

function Track({ projection, issues }: { projection: Projection | null; issues: Issue[] }) {
  const { uni, profile, term, audit, degree, ctx, change, open } = useUni()
  const steps = projection ? pathOf(ctx, projection) : []
  const now = steps.find((s) => s.term?.id === term.id)
  const [unit, { usual, max }] = [uni.creditStep === '0.5' ? 0.5 : 4, uni.load]
  const paces = [...new Set([usual - 2 * unit, usual - unit, usual, max, profile.pace])].sort((a, b) => a - b)
  const urgent = issues.filter((i) => i.tone === 'bad').length
  const next: [string, () => void] = (now?.planned ?? 0) < profile.pace && (!projection || projection.remaining > 0)
    ? [`Find ${term.name} courses`, () => open('explore', { f: encode({ ...NO_FILTERS, counts: true, offered: true }) })]
    : issues.some((i) => i.id.startsWith('times:')) ? ['Choose class times', () => open('timetable')]
    : ['Open final checklist', () => open('timetable', { checklist: '1' })]
  return <section className="overview-track" aria-labelledby="overview-track">
    <header className="page-head">
      <div>
        <h1 id="overview-track">{!projection ? degree!.name
          : projection.term ? `You could finish in ${projection.term.name}`
          : projection.remaining ? `At this pace you would finish after ${uni.terms.at(-1)!.name}`
          : 'Your credits already add up to a degree'}</h1>
        {projection && <div className="overview-pace">
          <span>{projection.remaining ? `Estimate with ${credits(uni, projection.remaining)} still to plan, taking` : 'Estimate with every credit planned. Your pace is'}</span>
          <Menu className="link overview-pick" label={`${credits(uni, profile.pace)} a term. Change pace`} trigger={<>{credits(uni, profile.pace)} a term<Icon as={ChevronDown} size={14} /></>}>
            <h3>Credits you take each term</h3>
            {paces.map((n) => <button key={n} type="button" role="menuitemradio" aria-checked={n === profile.pace} onClick={() => change((p) => ({ ...p, pace: n }))}>
              <span className="grow">{credits(uni, n)}</span>{n === usual ? <span className="soft tiny">Usual</span> : n === max && <span className="soft tiny">Most allowed</span>}
            </button>)}
          </Menu>
        </div>}
      </div>
      <div className="row wrap">
        {urgent > 0 && <button type="button" className="btn plain overview-urgent" onClick={() => document.getElementById('overview-issues')?.focus()}><Tag tone="bad">{plural(urgent, 'problem')} to fix</Tag></button>}
        <button type="button" className="btn primary" onClick={next[1]}>{next[0]}</button>
      </div>
    </header>
    {projection && <>
      <ol className="overview-path" aria-label={`Path to ${credits(uni, audit!.total)}`}>
        {([['d', 'Earned', audit!.earned], ['n', 'In progress', audit!.now]] as const).map(([c, label, v]) => v > 0 && (
          <li key={c} style={{ flexGrow: v }}><i className={c} aria-hidden="true" /><span className="strong">{label}</span><span>{credits(uni, v)}</span></li>
        ))}
        {steps.map((s) => (
          <li key={s.term?.id ?? 'later'} className={s.term?.id === term.id ? 'now' : undefined} style={{ flexGrow: s.planned + s.open }}>
            <i className="t" aria-hidden="true"><b style={{ width: `${(s.planned / (s.planned + s.open)) * 100}%` }} /></i>
            <span className="strong">{s.term?.name ?? 'Later'}</span>
            <span>{[s.planned && `${num(uni, s.planned)} planned`, s.open && `${num(uni, s.open)} to plan`].filter(Boolean).join(', ')}</span>
          </li>
        ))}
      </ol>
      <p className="key overview-key">
        <span>Earned <b>{num(uni, audit!.earned)}</b></span><span>In progress <b>{num(uni, audit!.now)}</b></span>
        <span>Planned <b>{num(uni, audit!.planned)}</b></span><span>Of <b>{credits(uni, audit!.total)}</b></span>
      </p>
      <div className="overview-foot">
        <Fold summary="What this estimate assumes"><ul className="overview-caveats">{projection.caveats.map((c) => <li key={c}>{c}</li>)}</ul></Fold>
        <button type="button" className="btn plain" onClick={() => open('degree', { tab: 'roadmap' })}>Plan every term</button>
      </div>
    </>}
    {!profile.attempts.length && <Note>
      <div className="between overview-wrap"><span>You have not added any courses yet, so this starts from zero.</span><button type="button" className="btn" onClick={() => open('setup')}>Add past courses</button></div>
    </Note>}
  </section>
}

function Needs() {
  const { uni, audit, term, ctx, open } = useUni()
  const [all, setAll] = useState(false)
  const list = useMemo(() => needs(audit!), [audit])
  const options = useMemo(() => new Map(list.map((l) => [l.key, uni.courses.filter((c) =>
    helps(l, c) && offering(uni, c, term) !== 'unusual' && ['eligible', 'conditional'].includes(facts(ctx, c).fit.status) && !facts(ctx, c).planned).length])), [list, uni, term, ctx])
  const settled = audit!.lines.filter((l) => !['outstanding', 'needs verification'].includes(l.status))
  const manual = audit!.lines.filter((l) => l.status === 'needs verification')
  const show = (l: Line, n: number) => (l.unit === 'credits' ? num(uni, n) : String(n))
  return <section className="section" aria-labelledby="overview-needs">
    <header><h2 id="overview-needs">What you still need</h2><button type="button" className="btn plain" onClick={() => open('degree')}>Degree plan</button></header>
    {!list.length && <p className="overview-clear"><Icon as={CircleCheck} />Every requirement Pathway can check is complete, in progress or planned.</p>}
    <ul className="list">{(all ? list : list.slice(0, SHOWN)).map((l) => {
      const n = options.get(l.key)!
      const gaps = l.groups?.filter((g) => g.all < g.each).map((g) => g.name)
      return <li key={l.key}><button type="button" className="item overview-need" onClick={() => open('explore', { f: encode({ ...NO_FILTERS, req: l.key }) })}>
        <span className="overview-what"><span className="strong">{l.req.label}</span><span className="soft small">{gaps?.length ? `Open areas: ${gaps.join('; ')}` : l.group}</span></span>
        <span className="overview-amount"><Meter line={l} /><span className="small nums">{l.unit === 'credits' ? credits(uni, left(l)) : plural(left(l), 'area')} left<span className="soft"> of {show(l, l.need)}</span></span></span>
        <span className="overview-go"><span>{n ? plural(n, 'course') : 'See courses'}</span><small className="soft">{n ? `you can take in ${term.name}` : 'none you can take yet'}</small></span>
        <Icon as={ChevronRight} />
      </button></li>
    })}</ul>
    {list.length > SHOWN && <button type="button" className="btn plain overview-more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show ${list.length - SHOWN} more`}</button>}
    <div className="overview-folds">
      {!!settled.length && <Fold summary={`${plural(settled.length, 'requirement')} covered`}><ul className="overview-settled">{settled.map((l) => <li key={l.key}><span>{l.req.label} <span className="soft small">{l.group}</span></span><StatusTag status={l.status} /></li>)}</ul></Fold>}
      {!!manual.length && <Fold summary={`${plural(manual.length, 'rule')} to confirm yourself`}>
        <ul className="overview-settled">{manual.map((l) => <li key={l.key}><span>{l.req.label}<span className="soft small">{l.req.text}</span></span></li>)}</ul>
        <a className="overview-official" href={uni.links.audit.url} target="_blank" rel="noreferrer">Check in {uni.links.audit.name}<Icon as={ArrowUpRight} size={14} /></a>
      </Fold>}
    </div>
  </section>
}

function NextCourses() {
  const { uni, profile, term, ctx, audit, open } = useUni()
  // The list holds still while courses are added from it, so nothing jumps under the pointer and a choice can be changed in place.
  const latest = useRef(ctx)
  latest.current = ctx
  const codes = useMemo(() => suggest(latest.current, 4).map((x) => x.course.code), [uni.id, term.id, profile.degree, profile.programs, profile.attempts])
  const total = useMemo(() => discover(ctx, { ...NO_FILTERS, counts: !!audit, offered: true, eligible: true }).results.length, [ctx, audit])
  return <section className="section" aria-labelledby="overview-next">
    <header><h2 id="overview-next">Good courses for {term.name}</h2>
      {total > codes.length && <button type="button" className="btn plain" onClick={() => open('explore', { f: encode({ ...NO_FILTERS, counts: !!audit, offered: true, eligible: true }) })}>See all {total}</button>}</header>
    {codes.length ? <ul className="list">{codes.map((c) => <Suggestion key={c} course={courseOf(uni, c)!} />)}</ul>
      : <Empty title={`Nothing to suggest for ${term.name}`}><p>No course you can take this term moves an open requirement forward. Try another term or browse everything.</p><button type="button" className="btn" onClick={() => open('explore')}>Browse courses</button></Empty>}
  </section>
}

export function Suggestion({ course }: { course: Course }) {
  const { uni, ctx, go } = useUni()
  const { fit, reasons, fitTimes, planned } = facts(ctx, course)
  const untimed = uni.noSections && fitTimes.state === 'none'
  return <li className="item overview-course">
    <div className="grow stack tight">
      <button type="button" className="overview-name" onClick={() => go({ course: course.code, prof: undefined })}><Code code={course.code} /><span className="strong">{course.title}</span></button>
      <ul className="overview-why">{reasons.map((r) => <li key={r}>{r}</li>)}</ul>
      {/* Only what changes the decision: a clean fit is already among the reasons. */}
      {(fit.status !== 'eligible' || (!untimed && !planned && fitTimes.state !== 'fits')) && <div className="row wrap">
        {fit.status !== 'eligible' && <FitTag fit={fit} />}{!untimed && !planned && fitTimes.state !== 'fits' && <Tag tone={fitTimes.state === 'clash' ? 'bad' : 'warn'}>{fitTimes.text}</Tag>}
      </div>}
    </div>
    <div className="row"><SaveCourse code={course.code} /><AddCourse course={course} /></div>
  </li>
}

function Week() {
  const { uni, profile, term, ctx, go, open } = useUni()
  const own = running(uni, profile, term.id)
  const codes = [...new Set([...profile.plan.filter((p) => p.term === term.id).map((p) => p.code), ...own.map((s) => s.course)])]
  const bad = own.filter((s) => clashes(check(ctx, s))).map((s) => s.id)
  const m = measure(own)
  return <section className="section" aria-labelledby="overview-week">
    <header><h2 id="overview-week">Your {term.name} week</h2>{!!codes.length && <button type="button" className="btn plain" onClick={() => open('timetable')}>Timetable</button>}</header>
    {uni.noSections && !own.length ? <NoSections uni={uni} /> : <MiniWeek profile={profile} sections={own} blocks={profile.blocks} bad={bad} tall={132} />}
    {codes.length ? <>
      {(!uni.noSections || own.length > 0) && <p className="soft small">{m.days ? `Class on ${plural(m.days, 'day')}, starting at ${clock(m.earliest!)} at the earliest and done by ${clock(m.latest!)}.` : 'No class times chosen yet.'}</p>}
      <ul>{codes.map((code) => {
        const list = own.filter((s) => s.course === code)
        return <li key={code}><button type="button" className="item overview-class" onClick={() => go({ course: code, prof: undefined })}>
          <Code code={code} />
          <span className="small soft">{list.length ? list.map((s) => <span key={s.id}>{s.code}, {when(s)}</span>) : uni.noSections ? courseOf(uni, code)?.title : 'No section chosen'}</span>
        </button></li>
      })}</ul>
    </> : <p className="soft">Nothing planned yet. Add a course to see it here.</p>}
  </section>
}

function Issues({ list }: { list: Issue[] }) {
  const { profile, change, open, go } = useUni()
  const heading = useKeepFocus(list.length)
  const act = ({ fix }: Issue) => {
    if ('edit' in fix) return change(fix.edit, fix.say)
    if (fix.term && fix.term !== profile.term) change((p) => ({ ...p, term: fix.term! }))
    const { view, ...rest } = fix.to
    if (view === 'overview') go(rest)
    else open(view, rest)
  }
  if (!list.length && !profile.plan.length) return null
  return <section className="section" aria-labelledby="overview-issues">
    <header><h2 id="overview-issues" ref={heading} tabIndex={-1}>{list.length ? 'Worth sorting out' : 'Nothing to fix'}</h2></header>
    {list.length ? <ul className="list">{list.map((i) => <li key={i.id} className="overview-issue">
      <Tag tone={i.tone}><span>{i.text}</span></Tag>
      <button type="button" className="btn" onClick={() => act(i)}>{i.fix.label}</button>
    </li>)}</ul>
      : <p className="soft">Prerequisites, overlaps, credit load and class times in your plan all check out against the rules Pathway has.</p>}
  </section>
}
