'use client'
import { CalendarDays, CircleCheck, CircleDashed, CircleX, Clock, Ellipsis, Flag, GripVertical, Info, Minus, Plane, Plus, Trash2, TriangleAlert } from 'lucide-react'
import { useMemo, useState, type Dispatch, type DragEvent, type SetStateAction } from 'react'
import { left, specific } from '../domain/audit'
import { NO_FILTERS, encode } from '../domain/discover'
import { dropCourse, moveCourse, planCourse, toggleAway } from '../domain/edit'
import { carried, offeringText, planIssues, project, type PlanIssue } from '../domain/roadmap'
import { passed } from '../domain/rules'
import { components } from '../domain/timetable'
import type { Attempt, Term } from '../domain/types'
import { AddToTerm } from './DegreeAdd'
import { inTerm, missingFirst, problems, problemWith, yearOf, years, type Cell } from './DegreeFacts'
import { CourseLink } from './DegreeRequirements'
import { Fold, Icon, IconButton, Menu, Tag, usePhone } from './kit'
import { AddCourse } from './parts'
import { courseOf, credits, hue, num, plural, unchecked, useUni } from './store'

const SHORT: Record<PlanIssue['kind'], string> = { prereq: 'Prerequisite', exclusion: 'No extra credit', overload: 'Too many credits', season: 'Not offered then', taken: 'Already taken' }
type Drag = { code: string; over?: string }

export function Roadmap() {
  const { uni, profile, audit, degree, ctx, change, go } = useUni()
  const [adding, setAdding] = useState<Term | null>(null)
  const [later, setLater] = useState(false)
  const [drag, setDrag] = useState<Drag | null>(null)
  const phone = usePhone()
  const [part, setPart] = useState<number | 'tray' | null>(null)
  const issues = useMemo(() => planIssues(ctx), [ctx])
  const projection = useMemo(() => project(ctx), [ctx])
  const board = useMemo(() => years(uni, profile.attempts), [uni, profile.attempts])
  const trouble = useMemo(() => (drag?.over ? problemWith(ctx, drag.code, drag.over) : undefined), [ctx, drag])
  const termOf = (id: string) => uni.terms.find((t) => t.id === id)!
  const move = (code: string, term: string) => change(profile.plan.some((p) => p.code === code) ? moveCourse(code, term) : planCourse(code, term), `${code} ${profile.plan.some((p) => p.code === code) ? 'moved' : 'added'} to ${termOf(term).name}`)

  // Show up to the estimated finish or the last planned course, and always at least the next academic year.
  const planned = profile.plan.map((p) => yearOf(termOf(p.term)))
  const end = Math.max(yearOf(uni.terms[0]) + 1, ...planned, projection?.term ? yearOf(projection.term) : 0)
  const shown = board.years.filter((y) => later || y.from <= end)
  // Phones show one year at a time, starting with the one being planned.
  const at = phone ? part ?? shown.find((y) => y.columns.flat().some((c) => c.term?.id === profile.term))?.from ?? shown[0].from : null
  const list = useMemo(() => problems(ctx), [ctx])
  const real = list.filter((p) => p.tone !== 'info')
  const todo = audit?.lines.filter((l) => l.status === 'outstanding' && specific(l)) ?? []
  const saved = profile.saved.filter((c) => !profile.plan.some((p) => p.code === c) && !profile.attempts.some((a) => a.code === c))
  const cell = (c: Cell) => c.term
    ? <TermCell key={c.key} cell={c} term={c.term} issues={issues} finish={projection?.term?.id === c.term.id} drag={drag} setDrag={setDrag} trouble={trouble} move={move} add={() => setAdding(c.term!)} />
    : <PastCell key={c.key} cell={c} />

  return <>
    <Finish projection={projection} />
    {!!issues.length && <Fold open={!phone} summary={<h2>{real.length ? `${plural(real.length, 'Problem')} to Sort Out` : 'Worth Checking'}</h2>}>
      <ul className="list">{list.map((p) => <li key={p.id} className="degree-issue">
        <Tag tone={p.tone} icon={p.tone === 'info' ? Info : TriangleAlert}><span className="sr">{p.issues.map((i) => SHORT[i.kind]).join(', ')}: </span></Tag>
        <p className="grow">{p.issues.map((i) => i.text).join(' ').length > 220 ? <>{p.issues.map((i) => `${i.text.split('. ')[0].replace(/\.$/, '')}.`).join(' ')} <button type="button" className="link" onClick={() => go({ course: p.code, prof: undefined })}>See why</button></> : p.issues.map((i) => i.text).join(' ')}</p>
        <Fixes issues={p.issues} move={move} />
      </li>)}</ul>
    </Fold>}
    {phone && <div className="pills degree-show" role="group" aria-label="Show">
      {[...shown.map((y) => [y.from, `${y.from} to ${y.from + 1}`] as const), ['tray', 'Still to plan'] as const].map(([id, name]) => <button key={id} type="button" className="pill" aria-pressed={at === id} onClick={() => setPart(id)}>{name}</button>)}
    </div>}
    <div className="degree-road">
      {at !== 'tray' && <div className="degree-years">
        {!!board.undated.length && (!phone || at === shown[0].from) && <section className="degree-year"><header><h2>Earlier Courses</h2><span className="soft small">Term not recorded</span></header>
          <ul className="degree-past degree-undated">{board.undated.map((a) => <PastCourse key={a.code} of={a} />)}</ul></section>}
        {shown.filter((y) => !phone || y.from === at).map((y) => {
          const body = <div className="degree-terms">{y.columns.map((col, i) => <div key={i} className="degree-col">{col.map(cell)}</div>)}</div>
          const total = y.columns.flat().reduce((t, c) => t + c.attempts.reduce((n, a) => n + (a.status === 'now' || passed(uni, a) ? courseOf(uni, a.code)?.credits ?? 0 : 0), 0) + (c.term ? inTerm(uni, profile.plan, c.term.id).credits : 0), 0)
          const name = `${y.from} to ${y.from + 1}`
          return <section key={y.from} className="degree-year" aria-label={name}>
            <header><h2>{name}</h2>{total > 0 && <span className="soft small nums">{credits(uni, total)}</span>}</header>{body}
          </section>
        })}
        {board.years.at(-1)!.from > end && <button type="button" className="btn plain degree-later" onClick={() => setLater(!later)}>{later ? 'Hide later years' : 'Show later years'}</button>}
      </div>}
      {(!phone || at === 'tray') && <aside className="stack loose degree-tray" aria-label="Not in your roadmap yet">
        {audit && <section className="section"><h2>Still to Plan</h2>
          {todo.length ? <ul className="list">{todo.map((l) => <li key={l.key}><Need label={l.req.label} group={l.group} twin={todo.some((o) => o !== l && o.req.label === l.req.label)} req={l.key} amount={l.unit === 'credits' ? credits(uni, left(l)) : plural(left(l), 'area')} /></li>)}</ul>
            : <p className="soft">{degree?.listed ? unchecked(degree.school) : 'All planned.'}</p>}</section>}
        <section className="section"><h2>Saved Courses</h2>
          {saved.length ? <ul className="list">{saved.map((code) => <li key={code} className="degree-saved" draggable onDragStart={(e) => lift(e, code, setDrag)} onDragEnd={() => setDrag(null)}>
            <span className="degree-grip"><Icon as={GripVertical} size={14} /></span><CourseLink code={code} /><AddCourse course={courseOf(uni, code)!} /></li>)}</ul>
            : <p className="soft">None yet.</p>}</section>
      </aside>}
    </div>
    {adding && <AddToTerm term={adding} onClose={() => setAdding(null)} />}
  </>
}

/** Each different way out, best first: add what is missing, move, or take it out. */
function Fixes({ issues, move }: { issues: PlanIssue[]; move: (code: string, term: string) => void }) {
  const { ctx, change, go } = useUni()
  const first = useMemo(() => issues.map((i) => missingFirst(ctx, i)).find(Boolean), [ctx, issues])
  const fixes = issues.filter((i, n) => i.fix && issues.findIndex((o) => o.fix?.label === i.fix!.label) === n)
  return <div className="row wrap">
    {first && <button type="button" className="btn" onClick={() => move(first.code, first.term.id)}>Add {first.code} to {first.term.name}</button>}
    {fixes.map(({ code, fix }) => <button key={fix!.label} type="button" className={`btn${first ? ' plain' : ''}`} onClick={() => (fix!.moveTo ? move(code, fix!.moveTo) : change(dropCourse(code), `${code} removed from your plan`))}>{fix!.label}</button>)}
    {!first && !fixes.length && <button type="button" className="btn" onClick={() => go({ course: issues[0].code, prof: undefined })}>Review {issues[0].code}</button>}
  </div>
}

function lift(e: DragEvent, code: string, setDrag: Dispatch<SetStateAction<Drag | null>>) {
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', code)
  // Changing the page inside dragstart makes Chrome cancel the drag.
  setTimeout(() => setDrag({ code }))
}

function Need({ label, group, twin, req, amount }: { label: string; group: string; /** Two programs can ask for the same thing. */ twin: boolean; req: string; amount: string }) {
  const { open } = useUni()
  return <button type="button" className="item degree-need" title={group} onClick={() => open('explore', { f: encode({ ...NO_FILTERS, req }) })}>
    <span className="grow"><span className="strong">{label}</span><span className={twin ? 'soft small degree-under' : 'sr'}> {group}</span></span><span className="small nums soft">{amount}</span><span className="sr">, find courses</span>
  </button>
}

function Finish({ projection }: { projection: ReturnType<typeof project> }) {
  const { uni, profile, change, open } = useUni()
  const step = uni.id === 'uoft' ? 0.5 : uni.id === 'nyu' ? 2 : 1
  const pace = (n: number) => change((p) => ({ ...p, pace: n }))
  if (!projection) return <div className="degree-finish"><p className="grow soft">No degree yet.</p><button type="button" className="btn" onClick={() => open('setup')}>Choose your degree</button></div>
  return <section className="degree-finish" aria-label="Graduation estimate">
    <div className="grow stack tight"><p aria-live="polite"><strong>{projection.term && projection.remaining ? `Estimated Finish: ${projection.term.name}` : projection.text}</strong></p>
      {!!projection.caveats.length && <Fold summary={<span className="small soft">About this estimate</span>}><ul className="degree-caveats small">{projection.caveats.map((c) => <li key={c}>{c}</li>)}</ul></Fold>}</div>
    <div className="degree-pace" role="group" aria-label="Credits you plan to take each term">
      <span className="small soft">Your pace</span>
      <IconButton icon={Minus} label="Fewer credits a term" disabled={profile.pace <= step} onClick={() => pace(Math.max(step, profile.pace - step))} />
      <output className="nums strong">{credits(uni, profile.pace)}</output>
      <IconButton icon={Plus} label="More credits a term" disabled={profile.pace >= uni.load.max} onClick={() => pace(Math.min(uni.load.max, profile.pace + step))} />
    </div>
  </section>
}

function PastCourse({ of: a }: { of: Attempt }) {
  const { uni, profile } = useUni()
  const { code, grade } = a
  const now = a.status === 'now'
  const failed = !now && !passed(uni, a)
  return <li className={`degree-was ${hue(profile, code)}${now ? ' now' : failed ? ' failed' : ''}`}><span className={`tag ${now ? 'info' : failed ? 'bad' : 'good'}`}><Icon as={now ? CircleDashed : failed ? CircleX : CircleCheck} size={14} /></span>
    <CourseLink code={code} /><span className="soft small nums">{now ? 'In progress' : grade ? <>{failed && 'Not passed, '}<span className="sr">Grade </span>{grade}</> : 'Completed'}</span></li>
}
function PastCell({ cell }: { cell: Cell }) {
  return <section className="degree-term over" aria-label={cell.name}><header><h3>{cell.name}</h3></header>
    <ul className="degree-past">{cell.attempts.map((a) => <PastCourse key={a.code} of={a} />)}</ul></section>
}

function TermCell({ cell, term, issues, finish, drag, setDrag, trouble, move, add }: {
  cell: Cell; term: Term; issues: PlanIssue[]; finish: boolean; drag: Drag | null; setDrag: Dispatch<SetStateAction<Drag | null>>; trouble?: string; move: (code: string, term: string) => void; add: () => void
}) {
  const { uni, profile, change, open } = useUni()
  const { courses, credits: planned } = inTerm(uni, profile.plan, term.id)
  const second = carried(uni, profile.attempts, term.id)
  const load = planned + second.reduce((t, c) => t + c.credits, 0)
  const away = profile.away.includes(term.id)
  const max = term.season === 'summer' ? uni.load.summerMax : uni.load.max
  const over = drag?.over === term.id
  const lifted = drag && courseOf(uni, drag.code)
  const runs = lifted && offeringText(uni, lifted, term)
  const home = profile.plan.find((p) => p.code === drag?.code)?.term === term.id
  const enter = (e: DragEvent) => { if (!drag) return; e.preventDefault(); if (!over) setDrag({ code: drag.code, over: term.id }) }
  const flip = () => change(toggleAway(term.id), away ? `${term.name} is open again` : `${term.name} marked as time away`)
  const heavy = load > max && term.season !== 'january'
  return <section aria-label={term.name} className={`degree-term${over && !home ? ' over-it' : ''}${over && trouble ? ' trouble' : ''}`}
    onDragEnter={enter} onDragOver={enter}
    onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag((d) => (d?.over === term.id ? { code: d.code } : d)) }}
    onDrop={(e) => { if (!drag) return; e.preventDefault(); setDrag(null); if (!home) move(drag.code, term.id) }}>
    <header><h3>{term.name}</h3><span className={`small nums ${heavy ? 'degree-heavy' : 'soft'}`}>{heavy && <Icon as={TriangleAlert} size={13} />}{load ? <>{num(uni, load)}{term.season === 'january' ? '' : ` of ${num(uni, max)}`}<span className="sr"> credits{term.season === 'january' ? '' : ' at most'}</span></> : ''}</span></header>
    <div className={`degree-load${heavy ? ' heavy' : ''}`} aria-hidden="true"><i style={{ width: `${Math.min(100, (load / max) * 100)}%` }} /></div>
    {!!cell.attempts.length && <ul className="degree-past">{cell.attempts.map((a) => <PastCourse key={a.code} of={a} />)}</ul>}
    {!!second.length && <ul className="degree-past">{second.map((c) => <li key={c.attempt.code} className={`degree-was now ${hue(profile, c.attempt.code)}`}><span className="tag info"><Icon as={CircleDashed} size={14} /></span><CourseLink code={c.attempt.code} /><span className="soft small">Second half</span></li>)}</ul>}
    <ul className="degree-courses">{courses.map(({ planned, course, span, continues }) => {
      const own = continues ? [] : issues.filter((i) => i.code === course.code && i.term === term.id)
      const elsewhere = uni.terms.filter((t) => t.id !== planned.term)
      const comps = term.published && !continues ? components(uni, course.code, term.id) : []
      const unset = comps.length > 0 && planned.sections.length < comps.length
      const times = () => { change((p) => ({ ...p, term: term.id })); open('timetable', { course: course.code }) }
      return <li key={course.code} className={`degree-chip ${hue(profile, course.code)}${continues ? ' continues' : ''}${drag?.code === course.code ? ' lifted' : ''}`} draggable={!continues} onDragStart={(e) => lift(e, course.code, setDrag)} onDragEnd={() => setDrag(null)}>
        <CourseLink code={course.code}>{continues ? 'Continues from the term before' : course.title}</CourseLink>
        <span className="small nums soft degree-cr">{num(uni, course.credits / span.length)}<span className="sr"> credits this term</span></span>
        {!continues && <Menu className="icon-btn" label={`Move or remove ${course.code}`} trigger={<Icon as={Ellipsis} />}>
          {!!comps.length && <><button type="button" onClick={times}><Icon as={CalendarDays} />Choose times</button><hr /></>}
          <h3>Move To</h3>
          {elsewhere.map((t) => <button key={t.id} type="button" onClick={() => move(course.code, t.id)}><span className="grow">{t.name}</span><span className="soft tiny">{offeringText(uni, course, t)}</span></button>)}
          <hr /><button type="button" onClick={() => change(dropCourse(course.code), `${course.code} removed from your plan`)}><Icon as={Trash2} />Remove from plan</button>
        </Menu>}
        {(!!own.length || unset) && <span className="degree-flags">
          {own.map((i) => <Tag key={i.id} tone={i.tone} icon={i.tone === 'info' ? Info : TriangleAlert}>{i.kind === 'prereq' && i.tone === 'info' ? 'Check prerequisites' : SHORT[i.kind]}</Tag>)}
          {unset && <button type="button" className="degree-times" onClick={times}><Icon as={Clock} size={13} />Choose times<span className="sr"> for {course.code}</span></button>}
        </span>}
      </li>
    })}</ul>
    {drag && !home ? <p className={`degree-drop small${over ? ' on' : ''}`}>{over ? trouble ?? `Drop to ${profile.plan.some((p) => p.code === drag.code) ? 'move' : 'add'} ${drag.code} here`
      : runs}</p>
      : <div className="between">{away ? <Tag icon={Plane}>Time away</Tag> : <button type="button" className="degree-add" onClick={add}><Icon as={Plus} size={14} />Add course<span className="sr"> to {term.name}</span></button>}
        {!load && (away ? <button type="button" className="btn plain" onClick={flip}>Undo<span className="sr"> time away in {term.name}</span></button> : <IconButton icon={Plane} size={15} label={`Time away in ${term.name}`} onClick={flip} />)}</div>}
    {finish && <p className="degree-flag"><Tag tone="good" icon={Flag}>Estimated finish</Tag></p>}
  </section>
}
