'use client'
import { ArrowUpDown, CalendarCheck, CalendarX, ChevronDown, CircleHelp, GitCompareArrows, ListFilter, Search, X } from 'lucide-react'
import { useId, useMemo, useState, type ReactNode } from 'react'
import { hasReviews } from '../domain/reviews'
import { NO_FILTERS, decode, discover, encode, type Filters, type Found } from '../domain/discover'
import { DAYS, DAY_NAMES, clock, components, running, when } from '../domain/timetable'
import type { Day } from '../domain/types'
import { Demo, Empty, FitTag, Fold, Icon, IconButton, Menu, Meter, MiniWeek, Modal, Note, Score, Tag, usePhone } from './kit'
import { AddCourse, Code, NoSections, SaveCourse } from './parts'
import { SORTS, chips, grouped, levelText, lineName, needs, progress, sorted, timesOf, understand, type Group, type Sort } from './exploreFacts'
import { credits, plural, useUni } from './store'
import './Explore.css'

const FIRST = 15
const MOST = 4

export function Explore() {
  const { uni, profile, term, audit, ctx, route, go, open } = useUni()
  const phone = usePhone()
  const f = route.f ?? ''
  const filters = useMemo(() => decode(f), [f])
  // The sentence as typed. It stands for `f`, so it is dropped as soon as anything else changes the filters.
  const [draft, setDraft] = useState<{ text: string; base: Filters; f: string; read: boolean; lost?: string; untimed?: boolean } | null>(null)
  const typed = draft?.f === f ? draft : null
  const [picked, setPicked] = useState<string[]>([])
  const [sheet, setSheet] = useState(false)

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
  const active = chips(ctx, filters)
  if (typed && filters.text && typed.text.trim() !== filters.text) active.push({ id: 'text', label: `"${filters.text}"`, off: { text: '' } })
  const left = hidden.reduce((n, h) => n + h.count, 0)
  const outstanding = needs(ctx)
  const line = audit?.lines.find((l) => l.key === filters.req)
  const examples = [
    'Electives without prerequisites', ...(audit ? [`My remaining ${uni.id === 'uoft' ? 'breadth' : 'core'} requirements`] : []), ...(uni.noSections ? ['Finance courses I can take'] : ['Economics with no Friday classes', 'Fits my timetable']), ...(hasReviews(uni) ? ['Highly rated professors'] : []), 'Manageable workload',
  ]
  const parts = PARTS.filter((p) => !uni.noSections || p.name !== 'Professor')
  const lift = hidden.map((h) => <button key={h.why + Object.keys(h.off)} type="button" onClick={() => set(h.off)}>
    <span className="grow">{h.why}</span><span className="soft tiny">Show {h.count}</span>
  </button>)
  const flip = (code: string) => setPicked((p) => (p.includes(code) ? p.filter((c) => c !== code) : [...p, code].slice(-MOST)))

  return <div className="page explore">
    <header className="page-head"><div><h1>Explore courses</h1>
      <p>{audit ? `Matched to your degree, your record and your ${term.name} timetable.` : `${uni.courses.length} courses from ${uni.links.catalogue.name}${uni.noSections ? '' : `, with times for ${term.name}`}.`}</p></div>{hasReviews(uni) && <Demo>Demo ratings</Demo>}</header>

    <search className="explore-ask">
      <label className="explore-field">
        <Icon as={Search} size={18} /><span className="sr">Describe the course you want</span>
        <input value={typed?.text ?? filters.text} placeholder={phone ? 'Describe the course you want' : 'Describe the course you want, or type a code, topic or professor'} autoComplete="off" spellCheck={false} enterKeyHint="search"
          onChange={(e) => ask(e.target.value, true)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
        {(typed?.text || filters.text) && <IconButton icon={X} label="Clear search" onClick={() => { setDraft(null); go({ f: encode(typed?.base ?? { ...filters, text: '' }) }) }} />}
      </label>
      {active.length > 0 ? <div className="pills" role="group" aria-label="Active filters">
        {typed?.read && <span className="soft small">Understood as</span>}
        {active.map((c) => <button key={c.id} type="button" className="pill on" aria-label={`Remove filter: ${c.label}`} onClick={() => set(c.off)}><span className="clip">{c.label}</span><Icon as={X} size={13} /></button>)}
        <button type="button" className="btn plain explore-clear" onClick={clear}>Clear all</button>
      </div> : !filters.text && <div className="explore-try"><span className="soft small">Try</span>
        {examples.map((e) => <button key={e} type="button" className="explore-example" onClick={() => ask(e, false)}>{e}</button>)}</div>}
      {typed?.lost && <p className="soft small">Nothing matches {typed.lost}, so it was left out.</p>}
      {typed?.untimed && <NoSections uni={uni} />}
    </search>

    {!audit ? <Note>Choose your degree and Pathway can show which courses count toward it. <button type="button" className="link" onClick={() => open('setup')}>Add your degree</button></Note>
      : outstanding.length > 0 && <section className="explore-needs" aria-labelledby="explore-needs">
        <h2 id="explore-needs">Still needed</h2>
        <div className="explore-strip">{outstanding.map((l) => (
          <button key={l.key} type="button" className="explore-need" aria-pressed={filters.req === l.key} onClick={() => set({ req: filters.req === l.key ? null : l.key, group: [] })}>
            <span>{lineName(outstanding, l)}</span><Meter line={l} /><small>{progress(ctx, l)}</small>
          </button>))}</div>
      </section>}
    {line && <div className="explore-req">
      <p><span className="strong">{line.req.label}</span> <span className="soft">for {line.group}.</span> {line.req.text} <button type="button" className="link" onClick={() => open('degree')}>See it in your degree</button></p>
      {line.groups && line.status === 'outstanding' && <div className="pills"><span className="soft small">Areas you still need</span>{line.groups.filter((g) => g.all < g.each).map((g) => (
        <button key={g.name} type="button" className="pill" aria-pressed={filters.group.includes(g.name)} onClick={() => set({ group: filters.group.includes(g.name) ? [] : [g.name] })}><span className="clip">{g.name}</span></button>))}</div>}
    </div>}

    <section className="explore-results" aria-label="Courses">
      <div className="explore-bar">
        {phone ? <button type="button" className="btn" onClick={() => setSheet(true)}><Icon as={ListFilter} />Filters{active.length > 0 && <span className="count">{active.length}</span>}</button>
          : <div className="pills" role="group" aria-label="Filters">
            <button type="button" className="pill" aria-pressed={filters.eligible} onClick={() => set({ eligible: !filters.eligible })}>Can take now</button>
            {!uni.noSections && <button type="button" className="pill" aria-pressed={filters.fits} onClick={() => set({ fits: !filters.fits })}>Fits my week</button>}
            {parts.map((p) => {
              const n = p.count(filters)
              return <Menu key={p.name} keep className={`pill${n ? ' on' : ''}`} trigger={<>{p.name}{n > 0 && <span className="count">{n}<span className="sr"> active</span></span>}<Icon as={ChevronDown} size={13} /></>}>
                <div className="explore-menu"><p.Body filters={filters} set={set} /></div>
              </Menu>
            })}
          </div>}
        <div className="explore-count">
          <p role="status" className="strong">{plural(results.length, 'course')}</p>
          {left > 0 && results.length > 0 && <Menu className="btn plain" trigger={<>{left} left out<Icon as={ChevronDown} size={14} /></>}><h3>Show the ones left out because</h3>{lift}</Menu>}
          <Menu className="btn plain" label={`Sorted by: ${SORTS[sort]}. Change`} trigger={<><Icon as={ArrowUpDown} size={14} />{SORTS[sort]}</>}>
            <h3>Sort by</h3>
            {(Object.keys(SORTS) as Sort[]).filter((s) => hasReviews(uni) || s !== 'rated').map((s) => <button key={s} type="button" role="menuitemradio" aria-checked={s === sort} onClick={() => go({ tab: s === 'useful' ? undefined : s })}>{SORTS[s]}</button>)}
          </Menu>
        </div>
      </div>

      {groups.map((g) => g.items.length > 0 && <Results key={g.id} group={g} picked={picked} flip={flip} only={groups.length === 1} />)}
      {!results.length && <Empty title="No course matches all of that">
        {hidden.length ? <><p>Lift one filter to see the courses it leaves out.</p><div className="explore-lift">{lift}</div></>
          : <p>{active.length || !filters.text ? 'Remove a filter or two, or describe it another way.' : `No course in Pathway matches "${filters.text}". Try a topic, a course code or a professor's name.`}</p>}
        <button type="button" className="btn" onClick={clear}>Show every course</button>
      </Empty>}
    </section>

    {picked.length > 0 && !route.compare && <div className="explore-tray" role="region" aria-label="Courses to compare">
      <ul>{picked.map((c) => <li key={c}><span className="code">{c}</span><IconButton icon={X} size={14} label={`Take ${c} out of the comparison`} onClick={() => flip(c)} /></li>)}</ul>
      <span className="soft small grow">{picked.length < 2 ? 'Pick another to compare' : picked.length === MOST ? 'Four is the most you can compare' : ''}</span>
      <button type="button" className="btn plain" onClick={() => setPicked([])}>Clear</button>
      <button type="button" className="btn primary" disabled={picked.length < 2} onClick={() => go({ compare: `courses:${picked}` })}><Icon as={GitCompareArrows} />Compare</button>
    </div>}
    {sheet && phone && <Modal title="Filters" label="Filters" onClose={() => setSheet(false)} footer={<>
      <button type="button" className="btn" onClick={clear} disabled={!f}>Clear all</button>
      <button type="button" className="btn primary grow" onClick={() => setSheet(false)}>Show {plural(results.length, 'course')}</button></>}>
      <div className="stack tight">
        <label className="check"><input type="checkbox" checked={filters.eligible} onChange={(e) => set({ eligible: e.target.checked })} />Can take now</label>
        {!uni.noSections && <label className="check"><input type="checkbox" checked={filters.fits} onChange={(e) => set({ fits: e.target.checked })} />Fits my timetable</label>}
      </div>
      {parts.map((p) => <section key={p.name} className="explore-part"><h2>{p.name}</h2><p.Body filters={filters} set={set} /></section>)}
    </Modal>}
  </div>
}

function Results({ group, picked, flip, only }: { group: Group; picked: string[]; flip: (code: string) => void; only: boolean }) {
  const [all, setAll] = useState(false)
  const { items, title, later } = group
  const shown = all ? items : items.slice(0, FIRST)
  const body = <>
    <ul className="list">{shown.map((x) => <Row key={x.course.code} found={x} on={picked.includes(x.course.code)} flip={flip} />)}</ul>
    {shown.length < items.length && <button type="button" className="btn explore-more" onClick={() => setAll(true)}>Show {items.length - shown.length} more</button>}
  </>
  if (!title) return body
  if (later && !only) return <Fold summary={<h2>{title} <span className="count">{items.length}</span></h2>}>{body}</Fold>
  return <section className="section"><h2>{title} <span className="count">{items.length}</span></h2>{body}</section>
}

function Row({ found, on, flip }: { found: Found; on: boolean; flip: (code: string) => void }) {
  const { uni, profile, term, route, ctx, go } = useUni()
  const { course, fit, fitTimes, reasons, rating } = found
  const code = course.code
  const here = useMemo(() => running(uni, profile, term.id, code), [uni, profile, term.id, code])
  const { mine, set } = timesOf(ctx, found)
  const main = set.find((s) => s.comp === components(uni, code, term.id)[0])
  // Times have their own column.
  const why = reasons.filter((r) => !/^(Fits|Your) /.test(r))
  return <li className="explore-row" data-on={route.course === code || undefined}>
    <div className="explore-what">
      <p className="explore-id"><Code code={code} /><span className="soft small">{credits(uni, course.credits)}</span></p>
      <h3><button type="button" className="explore-open" aria-current={route.course === code || undefined} onClick={() => go({ course: code, prof: undefined })}>{course.title}</button></h3>
      <p className="soft">{course.about}</p>
      {why.length > 0 && <ul className="explore-why">{why.map((r) => <li key={r}>{r}</li>)}</ul>}
    </div>
    <div className="explore-facts">
      <FitTag fit={fit} />
      {fitTimes.state === 'none' ? <span className="soft small">{fitTimes.text}</span>
        : fitTimes.state === 'clash' ? <><Tag tone="bad" icon={CalendarX}>Conflict</Tag><span className="soft small">{fitTimes.text}</span></>
        : fitTimes.state === 'unknown' ? <Tag tone="warn" icon={CircleHelp}>Times not announced</Tag>
        : <><Tag tone="good" icon={CalendarCheck}>{mine ? 'In your timetable' : here.length || profile.blocks.length ? fitTimes.text.startsWith('Fits, but') ? 'Fits, but full' : 'Fits' : 'Times available'}</Tag>{main && <span className="soft small">{when(main)}</span>}</>}
      {hasReviews(uni) && <span className="explore-rate">{rating && <span className="soft small">Course </span>}<Score of={rating} /></span>}
    </div>
    <div className="explore-week">{set.length > 0 && <MiniWeek profile={profile} sections={mine ? [...here, ...set] : here} ghost={mine ? [] : set} blocks={profile.blocks} tall={52} />}</div>
    <div className="explore-do">
      <IconButton icon={GitCompareArrows} label={on ? `Take ${code} out of the comparison` : `Compare ${code}`} aria-pressed={on} onClick={() => flip(code)} />
      <SaveCourse code={code} /><AddCourse course={course} />
    </div>
  </li>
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
  return <><h3>Department</h3><div className="explore-two"><Checks values={unique(uni.courses.map((c) => c.dept)).sort()} on={filters.dept} say={String} change={(dept) => set({ dept })} /></div>
    <h3>{uni.groupLabel === 'Breadth' ? 'Breadth category' : uni.groupLabel}</h3><Checks values={unique(uni.courses.map((c) => c.group)).sort()} on={filters.group} say={String} change={(group) => set({ group })} /></>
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
  if (uni.noSections) return offered
  const span = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => (from + i) * 60)
  return <><h3>Keep free</h3><div className="explore-days">{([1, 2, 3, 4, 5] as Day[]).map((d) => (
    <button key={d} type="button" className="pill" aria-pressed={filters.daysOff.includes(d)} onClick={() => set({ daysOff: filters.daysOff.includes(d) ? filters.daysOff.filter((x) => x !== d) : [...filters.daysOff, d].sort() })}><span>{DAYS[d]}<span className="sr">{DAY_NAMES[d].slice(3)}</span></span></button>))}</div>
    <Pick label="Earliest start" value={filters.notBefore} options={span(9, 17)} say={clock} change={(notBefore) => set({ notBefore })} />
    <Pick label="Latest finish" value={filters.notAfter} options={span(12, 21)} say={clock} change={(notAfter) => set({ notAfter })} />
    <h3>Availability</h3>
    {offered}
    <label className="check"><input type="checkbox" checked={filters.open} onChange={(e) => set({ open: e.target.checked })} />Has open sections</label></>
}
function Teaching({ filters, set }: PartProps) {
  const { uni, term } = useUni()
  const id = useId()
  const here = new Set(uni.sections.flatMap((s) => (s.term === term.id && s.instructor) || []))
  const people = uni.instructors.filter((i) => here.has(i.id) || i.id === filters.instructor).sort((a, b) => a.name.localeCompare(b.name))
  return <><div className="explore-pick"><label htmlFor={id}>Taught by</label><select id={id} className="select" value={filters.instructor ?? ''} onChange={(e) => set({ instructor: e.target.value || null })}>
    <option value="">Anyone</option>{people.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></div>
    {hasReviews(uni) && <><Pick label="Professor rating" value={filters.minRating} options={[3, 3.5, 4, 4.5]} say={(n) => `${n} or higher`} change={(minRating) => set({ minRating })} />
    <p className="soft small explore-hint">Averages of invented demo reviews. Professors without reviews are left out and counted, not scored low.</p></>}</>
}
function Workload({ filters, set }: PartProps) {
  const { uni } = useUni()
  return <><Pick label="Hours a week" value={filters.maxHours} options={[5, 7, 9, 12]} say={(n) => `Up to ${n}`} change={(maxHours) => set({ maxHours })} />
    {hasReviews(uni) && <Pick label="Difficulty out of 5" value={filters.maxDifficulty} options={[2, 2.5, 3, 3.5, 4]} say={(n) => `${n} or lower`} change={(maxDifficulty) => set({ maxDifficulty })} />}
    <p className="soft small explore-hint">Hours outside class, {hasReviews(uni) ? 'from one past sample syllabus or else demo reviews. Difficulty says nothing about teaching.' : 'from one past syllabus. Courses without one are left out and counted.'}</p></>
}
const PARTS: { name: string; count: (f: Filters) => number; Body: (p: PartProps) => ReactNode }[] = [
  { name: 'Subject', count: (f) => f.dept.length + f.group.length, Body: Subject },
  { name: 'Level', count: (f) => f.level.length + f.credits.length + Number(f.noPrereq), Body: Level },
  { name: 'Schedule', count: (f) => Number(f.daysOff.length > 0) + Number(f.notBefore !== null) + Number(f.notAfter !== null) + Number(f.offered) + Number(f.open), Body: Schedule },
  { name: 'Professor', count: (f) => Number(!!f.instructor) + Number(f.minRating !== null), Body: Teaching },
  { name: 'Workload', count: (f) => Number(f.maxHours !== null) + Number(f.maxDifficulty !== null), Body: Workload },
]
