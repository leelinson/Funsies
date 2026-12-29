'use client'
import { ChevronDown, ChevronRight, CircleCheck } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { helps, left, type Line } from '../domain/audit'
import { NO_FILTERS, discover, encode, facts, suggest } from '../domain/discover'
import { offering, project, type Projection } from '../domain/roadmap'
import { check, clashes, running, when } from '../domain/timetable'
import { CourseTile } from './CourseTile'
import { Count, Empty, Icon, Menu, Meter, MiniWeek, Tabs, Tag, usePhone } from './kit'
import { issuesOf, needs, pathOf, type Issue } from './OverviewFacts'
import { Code } from './parts'
import { courseOf, credits, plural, sampleProfile, unchecked, useUni } from './store'
import { Wall } from './Wall'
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
  const { ctx, audit, degree, route, go } = useUni()
  const projection = useMemo(() => project(ctx), [ctx])
  const issues = useMemo(() => issuesOf(ctx), [ctx])
  const list = useMemo(() => (audit ? needs(audit) : []), [audit])
  const tabs = [
    { value: 'courses', label: 'Next courses' }, { value: 'fix', label: <>To fix <Count n={issues.length} /></> },
    ...(audit && !degree?.listed ? [{ value: 'needs', label: <>Still need <Count n={list.length} /></> }] : []), { value: 'week', label: 'Week' },
  ]
  const tab = tabs.find((t) => t.value === route.tab)?.value ?? 'courses'
  return <div className="page">
    {audit ? <Track projection={projection} issues={issues} /> : <Begin />}
    <div className="stack loose">
      <Tabs label="Overview" value={tab} options={tabs} onChange={(t) => go({ tab: t === 'courses' ? undefined : t }, true)} />
      {tab === 'fix' ? <Issues list={issues} /> : tab === 'needs' ? <Needs list={list} /> : tab === 'week' ? <Week /> : <NextCourses />}
    </div>
  </div>
}

function Begin() {
  const { uni, change, open } = useUni()
  return <header className="page-head overview-begin">
    <div>
      <h1>What do you study?</h1>
      <p>Add your degree to see what to take next.</p>
    </div>
    <div className="row wrap">
      <button type="button" className="btn primary" onClick={() => open('setup')}>Add your degree</button>
      <button type="button" className="btn" onClick={() => change(() => sampleProfile(uni), 'Sample student loaded')}>Try a sample student</button>
    </div>
  </header>
}

function Track({ projection, issues }: { projection: Projection | null; issues: Issue[] }) {
  const { uni, profile, term, audit, degree, ctx, change, open } = useUni()
  const now = projection && pathOf(ctx, projection).find((s) => s.term?.id === term.id)
  const [unit, { usual, max }] = [uni.creditStep === '0.5' ? 0.5 : 4, uni.load]
  const paces = [...new Set([usual - 2 * unit, usual - unit, usual, max, profile.pace])].sort((a, b) => a - b)
  const next: [string, () => void] = (now?.planned ?? 0) < profile.pace && (!projection || projection.remaining > 0)
    ? [`Find ${term.name} courses`, () => open('explore', { f: encode({ ...NO_FILTERS, counts: true, offered: true }) })]
    : issues.some((i) => i.id.startsWith('times:')) ? ['Choose class times', () => open('timetable')]
    : ['Open final checklist', () => open('timetable', { checklist: '1' })]
  return <section className="overview-track" aria-labelledby="overview-track">
    <header className="page-head">
      <div>
        <h1 id="overview-track">{!projection ? (degree!.listed ? degree!.school : degree!.name)
          : projection.term ? `You could finish in ${projection.term.name}`
          : projection.remaining ? `You would finish after ${uni.terms.at(-1)!.name}`
          : 'You have enough credits'}</h1>
        {degree!.listed && <p>{unchecked(degree!.school)}</p>}
        {projection && <div className="overview-pace">
          <span>Estimate at</span>
          <Menu className="link overview-pick" label={`${credits(uni, profile.pace)} a term. Change pace`} trigger={<>{credits(uni, profile.pace)} a term<Icon as={ChevronDown} size={14} /></>}>
            <h3>Credits you take each term</h3>
            {paces.map((n) => <button key={n} type="button" role="menuitemradio" aria-checked={n === profile.pace} onClick={() => change((p) => ({ ...p, pace: n }))}>
              <span className="grow">{credits(uni, n)}</span>{n === usual ? <span className="soft tiny">Usual</span> : n === max && <span className="soft tiny">Most allowed</span>}
            </button>)}
          </Menu>
        </div>}
      </div>
      <button type="button" className="btn primary big" onClick={next[1]}>{next[0]}</button>
    </header>
    {projection && <Wall projection={projection} />}
    {!profile.attempts.length && <p className="between overview-wrap"><span className="soft">No past courses yet</span><button type="button" className="btn" onClick={() => open('setup')}>Add past courses</button></p>}
  </section>
}

function Needs({ list }: { list: Line[] }) {
  const { uni, term, ctx, open } = useUni()
  const options = useMemo(() => new Map(list.map((l) => [l.key, uni.courses.filter((c) =>
    helps(l, c) && offering(uni, c, term) !== 'unusual' && ['eligible', 'conditional'].includes(facts(ctx, c).fit.status) && !facts(ctx, c).planned).length])), [list, uni, term, ctx])
  return <section className="section" aria-labelledby="overview-needs">
    <h2 id="overview-needs" className="sr">What you still need</h2>
    {!list.length && <p className="overview-clear"><Icon as={CircleCheck} />Every requirement Pathway can check is covered.</p>}
    <ul className="list">{list.map((l) => {
      const n = options.get(l.key)!
      return <li key={l.key}><button type="button" className="item overview-need" onClick={() => open('explore', { f: encode({ ...NO_FILTERS, req: l.key }) })}>
        <span className="overview-what"><span className="strong">{l.req.label}</span><span className="soft small clip">{l.group}</span></span>
        <span className="overview-amount"><Meter line={l} unit={l.unit === 'credits' ? (uni.creditStep === '0.5' ? 0.5 : 4) : 1} /><span className="small nums">{l.unit === 'credits' ? credits(uni, left(l)) : plural(left(l), 'area')} left</span></span>
        <span className="overview-go">{n ? <>{plural(n, 'course')}<span className="sr"> you can take in {term.name}</span></> : 'See courses'}</span>
        <Icon as={ChevronRight} />
      </button></li>
    })}</ul>
    <button type="button" className="btn overview-more" onClick={() => open('degree')}>Open degree plan</button>
  </section>
}

function NextCourses() {
  const phone = usePhone()
  const { uni, profile, term, ctx, audit, open } = useUni()
  // The list holds still while courses are added from it, so nothing jumps under the pointer and a choice can be changed in place.
  const latest = useRef(ctx)
  latest.current = ctx
  const codes = useMemo(() => suggest(latest.current, phone ? 6 : 10).map((x) => x.course.code), [uni.id, term.id, profile.degree, profile.programs, profile.attempts, phone])
  const total = useMemo(() => discover(ctx, { ...NO_FILTERS, counts: !!audit, offered: true, eligible: true }).results.length, [ctx, audit])
  return <section className="section" aria-labelledby="overview-next">
    <h2 id="overview-next" className="sr">Good courses for {term.name}</h2>
    {codes.length ? <ul className="tiles">{codes.map((c) => <CourseTile key={c} className="overview-course" found={facts(ctx, courseOf(uni, c)!)} />)}</ul>
      : <Empty title={`Nothing to suggest for ${term.name}`}><p>Try another term, or browse everything.</p><button type="button" className="btn" onClick={() => open('explore')}>Browse courses</button></Empty>}
    {total > codes.length && <button type="button" className="btn overview-more" onClick={() => open('explore', { f: encode({ ...NO_FILTERS, counts: !!audit, offered: true, eligible: true }) })}>See all {total}</button>}
  </section>
}

function Week() {
  const { uni, profile, term, ctx, go, open } = useUni()
  const own = running(uni, profile, term.id)
  const codes = [...new Set([...profile.plan.filter((p) => p.term === term.id).map((p) => p.code), ...own.map((s) => s.course)])]
  const bad = own.filter((s) => clashes(check(ctx, s))).map((s) => s.id)
  return <section className="section" aria-labelledby="overview-week">
    <h2 id="overview-week" className="sr">Your {term.name} week</h2>
    <div className="overview-week">
      <MiniWeek profile={profile} sections={own} blocks={profile.blocks} bad={bad} tall={280} />
      <div className="stack">
        {codes.length ? <ul className="list">{codes.map((code) => {
          const list = own.filter((s) => s.course === code)
          return <li key={code}><button type="button" className="item overview-class" onClick={() => go({ course: code, prof: undefined })}>
            <Code code={code} />
            <span className="small soft">{list.length ? list.map((s) => <span key={s.id}>{when(s)}</span>) : 'No time chosen'}</span>
          </button></li>
        })}</ul> : <p className="soft">Nothing planned yet.</p>}
        <button type="button" className="btn overview-more" onClick={() => open('timetable')}>Open timetable</button>
      </div>
    </div>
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
  return <section className="section" aria-labelledby="overview-issues">
    <h2 id="overview-issues" ref={heading} tabIndex={-1} className={list.length ? 'sr' : undefined}>{list.length ? 'Worth sorting out' : 'Nothing to fix'}</h2>
    {list.length > 0 && <ul className="list">{list.map((i) => <li key={i.id} className="overview-issue">
      <Tag tone={i.tone}><span>{i.text}</span></Tag>
      <div className="row wrap"><button type="button" className="btn" onClick={() => act(i)}>{i.fix.label}</button>{i.why && <button type="button" className="btn plain" onClick={() => go({ course: i.why, prof: undefined })}>See why</button>}</div>
    </li>)}</ul>}
  </section>
}
