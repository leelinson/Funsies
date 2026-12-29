'use client'
import { ArrowUpDown, ChevronDown, GitCompareArrows, LayoutGrid, List, ListFilter, Search, X } from 'lucide-react'
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { NO_FILTERS, decode, discover, encode, type Filters, type Found } from '../domain/discover'
import { planCourse } from '../domain/edit'
import { DAYS, DAY_NAMES, check, clashes, clock, running } from '../domain/timetable'
import type { Day } from '../domain/types'
import { CourseRow, CourseTile } from './CourseTile'
import { Count, Empty, Icon, IconButton, Menu, Meter, MeterKey, MiniWeek, Modal, Segmented, Tabs, usePhone, useSetting } from './kit'
import { SORTS, chips, grouped, hasWorkload, levelText, lineName, needs, progress, sorted, timesOf, understand, type Group, type Sort } from './exploreFacts'
import { SectionOptions, firstLook } from './SectionOptions'
import { credits, num, plural, sectionsOf, useUni, usualCourse } from './store'
import { Week } from './Week'
import './Explore.css'

const FIRST = 12
const MOST = 4
/** Sections of one course on the calendar but not in the plan. */
type Look = { code: string; ids: string[] }

export function Explore() {
  const { uni, profile, term, audit, degree, ctx, route, go, open } = useUni()
  const phone = usePhone()
  const f = route.f ?? ''
  const filters = useMemo(() => decode(f), [f])
  // The sentence as typed. It stands for `f`, so it is dropped as soon as anything else changes the filters.
  const [draft, setDraft] = useState<{ text: string; base: Filters; f: string; read: boolean; lost?: string } | null>(null)
  const typed = draft?.f === f ? draft : null
  const [picked, setPicked] = useState<string[]>([])
  const [seen, setSeen] = useState<Found | null>(null)
  const [sheet, setSheet] = useState(false)
  const [tab, setTab] = useState('')
  const [view, setView] = useSetting('courses', 'list')
  const [wide, setWide] = useSetting('week', '380')
  const [look, setLook] = useState<Look | null>(null)
  // Whatever changes the list, the term or the school also ends the look, so the calendar never shows a course nobody is choosing.
  useEffect(() => setLook(null), [f, tab, term.id, uni.id, view])

  const set = (to: Partial<Filters>) => go({ f: encode({ ...filters, ...to }) })
  const ask = (text: string, replace: boolean) => {
    const base = typed?.base ?? { ...filters, text: '' }
    const next = understand(ctx, base, text)
    setDraft({ text, base, ...next })
    go({ f: next.f }, replace)
  }
  const clear = () => { setDraft(null); go({ f: '' }) }

  const { results, hidden } = useMemo(() => discover(ctx, filters), [ctx, filters])
  const sort = (route.tab && route.tab in SORTS ? route.tab : 'useful') as Sort
  const list = useMemo(() => sorted(results, sort), [results, sort])
  const groups: Group[] = sort === 'useful' && !filters.text ? grouped(ctx, list) : [{ id: 'all', title: '', items: list }]
  const group = groups.find((g) => g.id === tab) ?? groups[0]
  const active = chips(ctx, filters)
  if (typed && filters.text && typed.text.trim() !== filters.text) active.push({ id: 'text', label: `"${filters.text}"`, off: { text: '' } })
  const left = hidden.reduce((n, h) => n + h.count, 0)
  const outstanding = needs(ctx)
  const line = audit?.lines.find((l) => l.key === filters.req)
  const parts = PARTS.filter((p) => (p.name !== 'Workload' || hasWorkload(uni)))
  const lift = hidden.map((h) => <button key={h.why + Object.keys(h.off)} type="button" onClick={() => set(h.off)}>
    <span className="grow">{h.why}</span><span className="soft tiny">Show {h.count}</span>
  </button>)
  const flip = (code: string) => setPicked((p) => (p.includes(code) ? p.filter((c) => c !== code) : [...p, code].slice(-MOST)))

  return <div className="page explore">
    <header className="explore-head"><h1>Explore courses</h1>
      <Segmented label="Show courses as" value={view as 'list' | 'cards'} onChange={setView} options={[{ value: 'list', label: <><Icon as={List} />List</> }, { value: 'cards', label: <><Icon as={LayoutGrid} />Cards</> }]} /></header>

    <search className="explore-ask">
      <label className="explore-field">
        <Icon as={Search} size={22} /><span className="sr">Describe the course you want</span>
        <input value={typed?.text ?? filters.text} placeholder={phone ? 'No Friday classes, economics…' : 'Try no Friday classes, or economics without prerequisites'} autoComplete="off" spellCheck={false} enterKeyHint="search"
          onChange={(e) => ask(e.target.value, true)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
        {(typed?.text || filters.text) && <IconButton icon={X} label="Clear search" onClick={() => { setDraft(null); go({ f: encode(typed?.base ?? { ...filters, text: '' }) }) }} />}
      </label>
      {active.length > 0 && <div className="pills" role="group" aria-label="Active filters">
        {active.map((c) => <button key={c.id} type="button" className="pill on" aria-label={`Remove filter: ${c.label}`} onClick={() => set(c.off)}><span className="clip">{c.label}</span><Icon as={X} size={13} /></button>)}
        <button type="button" className="btn plain explore-clear" onClick={clear}>Clear all</button>
      </div>}
      {typed?.lost && <p className="soft small">Ignored {typed.lost}, which matches nothing.</p>}
    </search>

    <div className="explore-bar">
      {phone ? <button type="button" className="btn" onClick={() => setSheet(true)}><Icon as={ListFilter} />Filters{active.length > 0 && <span className="count">{active.length}</span>}</button>
        : <div className="pills" role="group" aria-label="Filters">
          <button type="button" className="pill" aria-pressed={filters.eligible} onClick={() => set({ eligible: !filters.eligible })}>Prerequisites met</button>
          <button type="button" className="pill" aria-pressed={filters.fits} onClick={() => set({ fits: !filters.fits })}>Fits my week</button>
          {parts.map((p) => {
            const n = p.count(filters)
            return <Menu key={p.name} keep className={`pill${n ? ' on' : ''}`} trigger={<>{p.name}{n > 0 && <span className="count">{n}<span className="sr"> active</span></span>}<Icon as={ChevronDown} size={13} /></>}>
              <div className="explore-menu"><p.Body filters={filters} set={set} /></div>
            </Menu>
          })}
        </div>}
      <div className="explore-count">
        <p role="status" className="strong">{plural(results.length, 'course')}</p>
        {left > 0 && results.length > 0 && <Menu className="btn plain" trigger={<>{left} hidden<Icon as={ChevronDown} size={14} /></>}><h3>Hidden because</h3>{lift}</Menu>}
        <Menu className="btn plain" label={`Sorted by: ${SORTS[sort]}. Change`} trigger={<><Icon as={ArrowUpDown} size={14} /><span className="explore-sort">{SORTS[sort]}</span></>}>
          <h3>Sort by</h3>
          {(Object.keys(SORTS) as Sort[]).filter((s) => s !== 'light' || hasWorkload(uni)).map((s) => <button key={s} type="button" role="menuitemradio" aria-checked={s === sort} onClick={() => go({ tab: s === 'useful' ? undefined : s })}>{SORTS[s]}</button>)}
        </Menu>
      </div>
    </div>

    <div className={`explore-split${audit && !outstanding.length ? ' no-needs' : ''}`} style={{ '--week': `${wide}px` } as React.CSSProperties}>
    {!audit ? <p className="explore-needs"><button type="button" className="btn" onClick={() => open('setup')}>Add your degree</button></p>
      : outstanding.length > 0 && <section className="explore-needs" aria-label="You still need">
        <h2>Still needed</h2>
        <div className="explore-strip">{outstanding.map((l) => (
          <button key={l.key} type="button" className="explore-need" aria-pressed={filters.req === l.key} onClick={() => set({ req: filters.req === l.key ? null : l.key, group: [] })}>
            <span>{lineName(outstanding, l)}</span><Meter line={l} unit={l.unit === 'credits' ? usualCourse(uni) : 1} /><small>{progress(ctx, l)}</small>
          </button>))}</div>
        {!degree?.listed && <div className="explore-total small">
          <p className="between"><span className="strong">Whole degree</span><span className="soft nums">{num(uni, audit.earned + audit.now + audit.planned)} of {num(uni, audit.total)}</span></p>
          <Meter line={{ need: audit.total, done: audit.earned, now: audit.now, planned: audit.planned }} />
          <MeterKey uni={uni} line={{ done: audit.earned, now: audit.now, planned: audit.planned }} /></div>}
      </section>}
    <section className="explore-results" aria-label="Courses">
      {line?.groups && line.status === 'outstanding' && <div className="pills" role="group" aria-label="Areas you still need">{line.groups.filter((g) => g.all < g.each).map((g) => (
        <button key={g.name} type="button" className="pill" aria-pressed={filters.group.includes(g.name)} onClick={() => set({ group: filters.group.includes(g.name) ? [] : [g.name] })}><span className="clip">{g.name}</span></button>))}</div>}
      {groups.length > 1 && <Tabs label="Courses by what you can do with them" value={group.id} options={groups.map((g) => ({ value: g.id, label: <>{g.title} <Count n={g.items.length} /></> }))} onChange={setTab} />}
      {group?.items.length > 0 && <Results key={group.id} items={group.items} cards={view === 'cards'} picked={picked} flip={flip} see={setSeen} look={look} setLook={setLook} />}
      {!results.length && <Empty title="No matches">
        {hidden.length ? <><p>Lift a filter to see more.</p><div className="explore-lift">{lift}</div></>
          : <p>{active.length || !filters.text ? 'Remove a filter, or say it another way.' : 'Try a topic, a course code or a professor.'}</p>}
        <button type="button" className="btn" onClick={clear}>Show all courses</button>
      </Empty>}
    </section>
    <Divider value={Number(wide)} set={(n) => setWide(String(n))} />
    <Beside found={seen} look={look} /></div>

    {picked.length > 0 && !route.compare && <div className="explore-tray" role="region" aria-label="Courses to compare">
      <ul>{picked.map((c) => <li key={c}><span className="code">{c}</span><IconButton icon={X} size={14} label={`Take ${c} out of the comparison`} onClick={() => flip(c)} /></li>)}</ul>
      <span className="soft small grow">{picked.length < 2 ? 'Pick another' : ''}</span>
      <button type="button" className="btn plain" onClick={() => setPicked([])}>Clear</button>
      <button type="button" className="btn primary" disabled={picked.length < 2} onClick={() => go({ compare: `courses:${picked}` })}><Icon as={GitCompareArrows} />Compare</button>
    </div>}
    {sheet && phone && <Modal title="Filters" label="Filters" onClose={() => setSheet(false)} footer={<>
      <button type="button" className="btn" onClick={clear} disabled={!f}>Clear all</button>
      <button type="button" className="btn primary grow" onClick={() => setSheet(false)}>Show {plural(results.length, 'course')}</button></>}>
      <div className="stack tight">
        <label className="check"><input type="checkbox" checked={filters.eligible} onChange={(e) => set({ eligible: e.target.checked })} />Prerequisites met</label>
        <label className="check"><input type="checkbox" checked={filters.fits} onChange={(e) => set({ fits: e.target.checked })} />Fits my timetable</label>
      </div>
      {parts.map((p) => <section key={p.name} className="explore-part"><h2>{p.name}</h2><p.Body filters={filters} set={set} /></section>)}
    </Modal>}
  </div>
}

function Results({ items, cards, picked, flip, see, look, setLook }: { items: Found[]; cards: boolean; picked: string[]; flip: (code: string) => void; see: (x: Found | null) => void; look: Look | null; setLook: (l: Look | null) => void }) {
  const { ctx } = useUni()
  const [all, setAll] = useState(false)
  const shown = all ? items : items.slice(0, FIRST)
  const Course = cards ? CourseTile : CourseRow
  return <>
    <ul className={cards ? 'tiles' : 'rows'}>{shown.map((x) => {
      const { code } = x.course
      const on = picked.includes(code)
      const open = look?.code === code
      return <Course key={code} found={x} className="explore-row" onMouseEnter={() => see(x)} onMouseLeave={() => see(null)} onFocus={() => see(x)} onBlur={() => see(null)}
        actions={<IconButton icon={GitCompareArrows} label={on ? `Take ${code} out of the comparison` : `Compare ${code}`} aria-pressed={on} onClick={() => flip(code)} />}
        {...(cards ? {} : { look: { open, flip: () => setLook(open ? null : { code, ids: firstLook(ctx, code, x.fitTimes.sets) }) } })}>
        {open && !cards && <Looking look={look} setLook={setLook} />}
      </Course>
    })}</ul>
    {shown.length < items.length && <button type="button" className="btn explore-more" onClick={() => setAll(true)}>Show {items.length - shown.length} more</button>}
  </>
}

const names = (list: { code: string }[]) => list.map((s) => s.code).join(' and ')
/** Tries sections on the calendar. The plan changes once, on the button. */
function Looking({ look: { code, ids }, setLook }: { look: Look; setLook: (l: Look | null) => void }) {
  const { uni, profile, term, ctx, change } = useUni()
  const now = sectionsOf(uni, ids)
  const planned = profile.plan.find((p) => p.code === code)
  const same = planned?.term === term.id && planned.sections.length === ids.length && ids.every((id) => planned.sections.includes(id))
  return <div className="looking">
    <SectionOptions ctx={ctx} code={code} ids={ids} onPick={(next) => setLook({ code, ids: next })} />
    <div className="looking-week"><MiniWeek profile={profile} sections={running(uni, profile, term.id, code)} ghost={now} blocks={profile.blocks} tall={120} /></div>
    <div className="row wrap">
      <button type="button" className="btn primary" disabled={same || !ids.length} onClick={() => { change(planCourse(code, term.id, ids), `${code} added to ${term.name} with ${names(now)}`); setLook(null) }}>{same ? 'In your week' : planned?.term === term.id ? 'Use these times' : `Add to ${term.name}`}</button>
      <button type="button" className="btn plain" onClick={() => setLook(null)}>Cancel</button>
    </div>
  </div>
}

const NARROW = 320
const WIDE = 620
/** Drags or arrows change how much room the week gets. */
function Divider({ value, set }: { value: number; set: (n: number) => void }) {
  const to = (n: number) => set(Math.max(NARROW, Math.min(WIDE, Math.round(n))))
  return <div className="explore-divider" role="separator" tabIndex={0} aria-orientation="vertical" aria-label="Width of your week" aria-valuemin={NARROW} aria-valuemax={WIDE} aria-valuenow={value}
    onKeyDown={(e) => { const step = { ArrowLeft: 20, ArrowRight: -20 }[e.key]; if (step) { e.preventDefault(); to(value + step) } }}
    onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
    onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) to(e.currentTarget.parentElement!.getBoundingClientRect().right - e.clientX - 12) }} />
}

/** The student's own week stays beside the results. Sections being tried show in it, or else the course under the pointer. */
function Beside({ found, look }: { found: Found | null; look: Look | null }) {
  const { uni, profile, term, ctx, open, go } = useUni()
  const own = running(uni, profile, term.id).filter((s) => s.course !== look?.code || look.ids.includes(s.id))
  const { mine, set } = found ? timesOf(ctx, found) : { mine: false, set: [] }
  const ghost = look ? sectionsOf(uni, look.ids).filter((s) => !own.includes(s)) : mine ? [] : set
  const all = [...own, ...(look ? ghost : [])]
  const bad = all.filter((s) => clashes(check(ctx, s, all.filter((x) => x !== s)))).map((s) => s.id)
  return <aside className="explore-week" aria-label={`Your ${term.name} week`}>
    <header className="between"><h2>{term.name}</h2><button type="button" className="btn plain" onClick={() => open('timetable')}>Timetable</button></header>
    <Week profile={profile} sections={own} ghost={ghost} blocks={profile.blocks} bad={bad} onPick={(s) => go({ course: s.course, prof: undefined })} />
    <p className="soft small" role={look ? 'status' : undefined}>{look ? ghost.length > 0 && `Trying ${look.code} ${names(sectionsOf(uni, look.ids))}.` : !found || mine ? '' : ghost.length ? `${found.course.code} would go here.` : `${found.course.code}: ${found.fitTimes.text}.`}</p>
  </aside>
}

type PartProps = { filters: Filters; set: (to: Partial<Filters>) => void }
const Checks = <T extends string | number>({ values, on, say, change }: { values: T[]; on: T[]; say: (v: T) => ReactNode; change: (v: T[]) => void }) => <>{values.map((v) => (
  <label key={v} className="check"><input type="checkbox" checked={on.includes(v)} onChange={() => change(on.includes(v) ? on.filter((x) => x !== v) : [...on, v])} />{say(v)}</label>))}</>
const unique = <T,>(list: (T | undefined)[]) => [...new Set(list.filter((x) => x !== undefined))] as T[]
/** A number from a short list, plus the current one when a search set something in between. */
function Pick({ label, value, options, say, change }: { label: string; value: number | null; options: number[]; say: (n: number) => string; change: (n: number | null) => void }) {
  const id = useId()
  const all = value === null || options.includes(value) ? options : [...options, value].sort((a, b) => a - b)
  return <div className="explore-pick"><label htmlFor={id}>{label}</label>
    <select id={id} className="select" value={value ?? ''} onChange={(e) => change(e.target.value ? Number(e.target.value) : null)}>
      <option value="">Any</option>{all.map((n) => <option key={n} value={n}>{say(n)}</option>)}
    </select></div>
}

function Subject({ filters, set }: PartProps) {
  const { uni } = useUni()
  const here = filters.school.length ? uni.courses.filter((c) => filters.school.includes(c.school)) : uni.courses
  return <><h3>Department</h3><div className="explore-two"><Checks values={unique([...here.map((c) => c.dept), ...filters.dept]).sort()} on={filters.dept} say={String} change={(dept) => set({ dept })} /></div>
    <h3>{uni.groupLabel === 'Breadth' ? 'Breadth category' : uni.groupLabel}</h3><Checks values={unique(uni.courses.map((c) => c.group)).sort()} on={filters.group} say={String} change={(group) => set({ group })} /></>
}
function School({ filters, set }: PartProps) {
  const { uni } = useUni()
  const taught = new Set(uni.courses.map((c) => c.school))
  return <Checks values={uni.degrees.filter((d) => taught.has(d.id)).map((d) => d.id)} on={filters.school} say={(id) => uni.degrees.find((d) => d.id === id)!.school} change={(school) => set({ school })} />
}
function Level({ filters, set }: PartProps) {
  const { uni } = useUni()
  const up = (a: number, b: number) => a - b
  return <><h3>Year level</h3><Checks values={unique(uni.courses.map((c) => c.level)).sort(up)} on={filters.level} say={levelText} change={(level) => set({ level: level.sort(up) })} />
    <h3>Credits</h3><Checks values={unique(uni.courses.map((c) => c.credits)).sort(up)} on={filters.credits} say={(v) => credits(uni, v)} change={(list) => set({ credits: list.sort(up) })} />
    <h3>Prerequisites</h3><label className="check"><input type="checkbox" checked={filters.noPrereq} onChange={(e) => set({ noPrereq: e.target.checked })} />No prerequisites</label></>
}
function Schedule({ filters, set }: PartProps) {
  const { uni, term } = useUni()
  const offered = <label className="check"><input type="checkbox" checked={filters.offered} onChange={(e) => set({ offered: e.target.checked })} />Offered in {term.name}</label>
  const span = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => (from + i) * 60)
  return <><h3>Keep free</h3><div className="explore-days">{([1, 2, 3, 4, 5] as Day[]).map((d) => (
    <button key={d} type="button" className="pill" aria-pressed={filters.daysOff.includes(d)} onClick={() => set({ daysOff: filters.daysOff.includes(d) ? filters.daysOff.filter((x) => x !== d) : [...filters.daysOff, d].sort() })}><span>{DAYS[d]}<span className="sr">{DAY_NAMES[d].slice(3)}</span></span></button>))}</div>
    <Pick label="Earliest start" value={filters.notBefore} options={span(9, 17)} say={clock} change={(notBefore) => set({ notBefore })} />
    <Pick label="Latest finish" value={filters.notAfter} options={span(12, 21)} say={clock} change={(notAfter) => set({ notAfter })} />
    <h3>Availability</h3>
    {offered}
    <label className="check"><input type="checkbox" checked={filters.open} onChange={(e) => set({ open: e.target.checked })} />Has open sections</label>
    <label className="check"><input type="checkbox" checked={filters.online} onChange={(e) => set({ online: e.target.checked })} />Online, no set time</label></>
}
function Teaching({ filters, set }: PartProps) {
  const { uni, term } = useUni()
  const id = useId()
  const here = new Set(uni.sections.flatMap((s) => (s.term === term.id && s.instructor) || []))
  const people = uni.instructors.filter((i) => here.has(i.id) || i.id === filters.instructor).sort((a, b) => a.name.localeCompare(b.name))
  return <><div className="explore-pick"><label htmlFor={id}>Taught by</label><select id={id} className="select" value={filters.instructor ?? ''} onChange={(e) => set({ instructor: e.target.value || null })}>
    <option value="">Anyone</option>{people.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></div>
</>
}
function Workload({ filters, set }: PartProps) {
  return <><Pick label="Hours a week" value={filters.maxHours} options={[5, 7, 9, 12]} say={(n) => `Up to ${n}`} change={(maxHours) => set({ maxHours })} />
    <p className="soft small explore-hint">From one past syllabus.</p></>
}
const PARTS: { name: string; count: (f: Filters) => number; Body: (p: PartProps) => ReactNode }[] = [
  { name: 'School', count: (f) => f.school.length, Body: School },
  { name: 'Subject', count: (f) => f.dept.length + f.group.length, Body: Subject },
  { name: 'Level', count: (f) => f.level.length + f.credits.length + Number(f.noPrereq), Body: Level },
  { name: 'Schedule', count: (f) => Number(f.daysOff.length > 0) + Number(f.notBefore !== null) + Number(f.notAfter !== null) + Number(f.offered) + Number(f.open) + Number(f.online), Body: Schedule },
  { name: 'Professor', count: (f) => Number(!!f.instructor), Body: Teaching },
  { name: 'Workload', count: (f) => Number(f.maxHours !== null), Body: Workload },
]
