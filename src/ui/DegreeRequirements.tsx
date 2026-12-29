'use client'
import { ArrowUpRight, Check, ChevronRight, Circle, CircleCheck, CircleDashed, CircleHelp, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { countable, left, listed, mostUrgent, specific, type Audit, type Item, type Line, type Stage, type Status } from '../domain/audit'
import { NO_FILTERS, discover, encode, type Found } from '../domain/discover'
import { chain, project } from '../domain/roadmap'
import { nice } from './TimetableFacts'
import { passed } from '../domain/rules'
import { serious, shared, uses } from './DegreeFacts'
import { CheckList, Empty, FitTag, Fold, Icon, Meter, MeterKey, Note, Segmented, Tag } from './kit'
import { AddCourse, Code } from './parts'
import { courseOf, credits, hue, num, plural, useUni } from './store'
import { Wall } from './Wall'

const STAGE: Record<Stage, [LucideIcon, string]> = { done: [CircleCheck, 'Completed'], now: [CircleDashed, 'In progress'], planned: [Circle, 'Planned'] }
const MARK: Record<Status, [LucideIcon, string]> = {
  completed: [CircleCheck, 'good'], 'in progress': [CircleDashed, 'info'], planned: [CircleDashed, 'info'], outstanding: [Circle, ''], 'needs verification': [CircleHelp, 'warn'],
}
type Show = 'all' | 'open' | 'courses'

export function Requirements() {
  const { uni, profile, audit, ctx, open, go } = useUni()
  const [show, setShow] = useState<Show>('all')
  const [opened, setOpened] = useState<string[]>(() => { const first = audit && mostUrgent(audit); return first ? [first.key] : [] })
  if (!audit) return <Empty title="Choose a degree to see what it needs">
    <p>Pathway then checks every course you have taken or planned against its rules, and shows which courses fill each gap.</p>
    <button type="button" className="btn primary" onClick={() => open('setup')}>Choose your degree</button>
  </Empty>

  const have = audit.earned + audit.now + audit.planned
  const gap = Math.max(0, audit.total - have)
  const todo = (l: Line) => l.status === 'outstanding' || l.status === 'needs verification'
  const flip = (key: string) => setOpened(opened.includes(key) ? opened.filter((k) => k !== key) : [...opened, key])
  const projection = project(ctx)
  const issues = serious(ctx)
  const twice = shared(audit)
  const used = uses(audit)
  const limit = ctx.uni.degrees.find((d) => d.id === profile.degree)?.shareLimit
  return <>
    {audit.warnings.map((w) => <Note key={w.id} tone="warn"><div className="between degree-warning"><span>{w.text}</span>
      {w.id.startsWith('mix:') && <button type="button" className="btn" onClick={() => go({ tab: 'scenarios' })}>See programs you could add</button>}</div></Note>)}
    <section className="degree-total" aria-label="Credits toward your degree">
      <p><strong>{audit.total ? `${num(uni, have)} of ${credits(uni, audit.total)}` : credits(uni, have)}</strong> <span className="soft">{gap ? `earned, in progress or planned. ${credits(uni, gap)} left to plan.` : 'earned, in progress or planned.'}</span></p>
      {projection ? <Wall projection={projection} /> : <>{!!audit.total && <Meter line={{ need: audit.total, done: audit.earned, now: audit.now, planned: audit.planned }} />}
        <MeterKey uni={uni} line={{ done: audit.earned, now: audit.now, planned: audit.planned }} /></>}
    </section>
    <div className="columns degree-columns">
      <div className="stack loose">
        <Segmented<Show> label="Show" value={show} onChange={setShow} options={[{ value: 'all', label: 'All requirements' }, { value: 'open', label: 'Still to do' }, { value: 'courses', label: 'By course' }]} />
        {show === 'courses' ? <ByCourse audit={audit} used={used} /> : audit.groups.map((g) => {
          const lines = show === 'open' ? g.lines.filter(todo) : g.lines
          const met = g.lines.filter((l) => l.status === 'completed').length
          const { source, partial } = ctx.uni.programs.find((p) => p.id === g.id) ?? {}
          return <section key={g.id} className="section" aria-labelledby={g.id}>
            <header><h2 id={g.id}>{g.name}</h2>{g.lines.some((l) => l.status !== 'needs verification') && <span className="soft small">{met} of {g.lines.length} complete</span>}</header>
            {lines.length ? <div className="list">{lines.map((l) => <Row key={l.key} line={l} used={used} open={opened.includes(l.key)} flip={() => flip(l.key)} />)}</div>
              : <p className="soft">Nothing left to plan here.</p>}
            {source && <p className="small soft">{partial && 'Pathway could only check part of this program. Go by the official page for the rest. '}<a className="link" href={source.url} target="_blank" rel="noreferrer">Official rules for this program<span className="sr"> (opens in a new tab)</span></a>, read on {nice(source.date)}</p>}
          </section>
        })}
      </div>
      <aside className="stack loose" aria-label="About this check">
        {projection && <section className="section"><h2>Graduation estimate</h2>
          <p>{projection.text}</p>
          <p><button type="button" className="link" onClick={() => go({ tab: 'roadmap' })}>{issues ? `Sort out ${plural(issues, 'problem')} in your roadmap` : 'See it term by term'}</button></p></section>}
        {audit.groups.length > 2 && <section className="section"><h2>Counting toward two programs</h2>
          {twice.length ? <ul className="stack">{twice.map((x) => <li key={x.code}><CourseLink code={x.code} /><span className="soft small degree-under">{listed(x.programs)}</span></li>)}</ul> : <p className="soft">No course is doing double duty yet.</p>}
          {limit && <p className="soft small">{twice.length} of {limit.courses} allowed. {limit.text}</p>}</section>}
        {!!audit.ignored.length && <section className="section"><h2>Not counted</h2>
          <ul className="stack">{audit.ignored.map((x) => <li key={x.code}><CourseLink code={x.code} /><span className="soft small degree-under">{x.why}</span></li>)}</ul></section>}
        <section className="section"><h2>Before you rely on this</h2>
          <p className="soft small">Pathway wrote these rules from {uni.source}, read on {nice(uni.dataAsOf)}. It can have missed something. Only {uni.links.audit.name} can confirm your degree.</p>
          <Official /></section>
      </aside>
    </div>
  </>
}

function Official() {
  const { audit, catalogue } = useUni().uni.links
  return <p className="row wrap small degree-links">{[audit, catalogue].map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="row">{l.name}<Icon as={ArrowUpRight} size={13} /><span className="sr">, opens in a new tab</span></a>)}</p>
}

/** A course that opens its details, or plain text when the catalogue does not have it. */
export function CourseLink({ code, children }: { code: string; children?: ReactNode }) {
  const { uni, go } = useUni()
  const course = courseOf(uni, code)
  return course ? <button type="button" className="degree-course" onClick={() => go({ course: code, prof: undefined })}><Code code={code} /><span className="degree-title">{children ?? course.title}</span></button>
    : <span className="code">{code}</span>
}

function remaining(uni: ReturnType<typeof useUni>['uni'], line: Line): string {
  const { req, status, items } = line
  if (status === 'needs verification') return "Pathway can't check this one"
  if (status === 'completed') return 'Done'
  const waiting = (stage: Stage) => listed(items.filter((i) => i.stage === stage).map((i) => i.course.code).slice(0, 3))
  if (status === 'in progress') return items.filter((i) => i.stage === 'now').length > 3 ? 'Covered once you pass what you are taking' : `Covered once you pass ${waiting('now')}`
  if (status === 'planned') return 'Covered by your plan'
  if (req.kind !== 'spread') return `${credits(uni, left(line))} left to plan`
  const n = left(line)
  return `${n} more ${n === 1 ? 'area' : 'areas'} to cover`
}

function Row({ line, used, open, flip }: { line: Line; used: Map<string, Line[]>; open: boolean; flip: () => void }) {
  const { uni, open: visit } = useUni()
  const { req, status } = line
  const [icon, tone] = MARK[status]
  const show = (n: number) => (line.unit === 'credits' ? num(uni, n) : String(n))
  const body = `body-${line.key}`
  const find = () => visit('explore', { f: encode({ ...NO_FILTERS, req: line.key }) })
  return <div className={`degree-req${open ? ' open' : ''}`}>
    <div className="degree-line">
      <button type="button" className="degree-flip" aria-expanded={open} aria-controls={open ? body : undefined} onClick={flip}>
        <span className="degree-chev"><Icon as={ChevronRight} size={14} /></span>
        <span className={`tag ${tone}`}><Icon as={icon} /></span>
        <span className="degree-name"><span className="strong">{req.label}</span><span className="sr">Status: {status}.</span><span className="soft small">{remaining(uni, line)}</span></span>
        {req.kind !== 'manual' && <span className="degree-progress"><Slots line={line} /><span className="nums small"><span className="sr">, </span>{show(Math.min(line.need, line.done + line.now + line.planned))} of {show(line.need)}{line.unit === 'credits' ? '' : ' areas'}</span></span>}
      </button>
      {status === 'outstanding' && <button type="button" className="btn degree-find" onClick={find}>Find courses<span className="sr"> for {req.label}, {line.group}</span></button>}
    </div>
    {open && <Detail id={body} line={line} used={used} find={find} />}
  </div>
}

/** The courses that fill a requirement, as blocks, with the empty places after them. */
function Slots({ line }: { line: Line }) {
  const { uni, profile } = useUni()
  const unit = uni.creditStep === '0.5' ? 0.5 : 4
  if (line.unit !== 'credits' || line.need / unit > 6) return <Meter line={line} unit={line.unit === 'credits' ? undefined : 1} />
  const have = line.items.reduce((t, i) => t + i.course.credits, 0)
  return <span className="degree-slots" aria-hidden="true">
    {line.items.map(({ course, stage }) => <i key={course.code} className={`wall-brick ${hue(profile, course.code)} ${stage}`} style={{ flexGrow: course.credits / unit }}>{course.code}</i>)}
    {Array.from({ length: Math.max(0, Math.ceil((line.need - have) / unit)) }, (_, i) => <i key={i} className="degree-gap" />)}
  </span>
}

function Detail({ id, line, used, find }: { id: string; line: Line; used: Map<string, Line[]>; find: () => void }) {
  const { uni, ctx } = useUni()
  const { req, status, items, groups } = line
  const options = status === 'outstanding' ? discover(ctx, { ...NO_FILTERS, req: line.key })
    // A course that overlaps one you have would earn nothing.
    .results.filter((x) => x.fit.status !== 'taken' && !x.planned && !x.fit.notes.some((n) => n.startsWith("You can't get credit"))) : []
  const stages = (['done', 'now', 'planned'] as const).map((s) => [s, items.filter((i) => i.stage === s)] as const).filter(([, own]) => own.length)
  return <div id={id} className="degree-detail">
    <p className="soft">{req.text}</p>
    {status === 'needs verification' && <Official />}
    {groups && <ul className="degree-areas">{groups.map((g) => {
      const full = g.done >= g.each
      return <li key={g.name}><Tag tone={full ? 'good' : g.all >= g.each ? 'info' : 'none'} icon={full ? CircleCheck : g.all > 0 ? CircleDashed : Circle}><span className="grow">{g.name}</span></Tag>
        <span className="nums small soft">{num(uni, g.all)} of {num(uni, g.each)}<span className="sr"> credits{full ? ', done' : g.all >= g.each ? ', covered once you pass' : ''}</span></span></li>
    })}</ul>}
    {stages.map(([stage, own]) => <Evidence key={stage} stage={stage} items={own} line={line} used={used} />)}
    {status === 'outstanding' && <section className="stack tight">
      <h3>{options.length ? 'Courses that would count' : 'No course in Pathway fills this'}</h3>
      {!!options.length && <div className="list">{options.slice(0, 3).map((x) => <Option key={x.course.code} found={x} />)}</div>}
      {options.length > 3 && <p><button type="button" className="link" onClick={find}>See every course that counts</button></p>}
    </section>}
  </div>
}

function Evidence({ stage, items, line, used }: { stage: Stage; items: Item[]; line: Line; used: Map<string, Line[]> }) {
  const { uni } = useUni()
  // Totals list nearly every course, which says little: keep them folded.
  const rows = <ul className="degree-evidence">{items.map(({ course }) => {
    const also = (used.get(course.code) ?? []).filter((l) => l.key !== line.key)
    return <li key={course.code}><CourseLink code={course.code} /><span className="soft small nums">{credits(uni, course.credits)}</span>
      {!!also.length && <span className="soft small degree-also">Also counts toward {listed(also.map((l) => (l.req.label === line.req.label ? `${l.req.label} for ${l.group}` : l.req.label)))}</span>}</li>
  })}</ul>
  const head = <Tag tone={stage === 'done' ? 'good' : 'info'} icon={STAGE[stage][0]}>{STAGE[stage][1]}, {plural(items.length, 'course')}</Tag>
  return items.length > 5 ? <Fold summary={head}>{rows}</Fold> : <div className="stack tight">{head}{rows}</div>
}

/** One way to fill a gap: can I take it, what must come first, and what it opens up. */
function Option({ found: { course, fit, reasons } }: { found: Found }) {
  const { uni, profile } = useUni()
  const { needs, unlocks } = chain(uni, course.code)
  return <div className="degree-option">
    <div className="degree-option-main">
      <div className="degree-option-head"><CourseLink code={course.code} /><span className="soft small nums">{credits(uni, course.credits)}</span></div>
      <p className="row wrap degree-facts"><FitTag fit={fit} />{reasons.filter((r) => !/^(Counts toward|Unlocks|No prereq)/.test(r)).slice(0, 1).map((r) => <span key={r} className="soft small">{r}</span>)}</p>
      {(!!needs.length || !!unlocks.length) && <Fold summary={<span className="small">{needs.length ? 'What comes before' : 'What it leads to'}{needs.length && unlocks.length ? ' and after' : ''}</span>}>
        <dl className="degree-chain">
          {fit.check && <><dt>Before</dt><dd><CheckList check={fit.check} />
            <span className="degree-codes">{needs.filter((c) => courseOf(uni, c) && !profile.attempts.some((a) => a.code === c && (a.status === 'now' || passed(uni, a)))).map((c) => <CourseLink key={c} code={c} />)}</span></dd></>}
          <dt>This course</dt><dd><span className="strong">{course.code}</span></dd>
          {!!unlocks.length && <><dt>After</dt><dd className="degree-codes">{unlocks.map((c) => <CourseLink key={c} code={c} />)}</dd></>}
        </dl>
      </Fold>}
    </div>
    <AddCourse course={course} />
  </div>
}

/** The same check from the other side: what each course is used for. */
function ByCourse({ audit, used }: { audit: Audit; used: Map<string, Line[]> }) {
  const { uni, profile } = useUni()
  const { items } = countable(uni, profile.attempts, profile.plan)
  if (!items.length) return <Empty title="No courses yet"><p>Courses you have taken or planned show up here with everything they count toward.</p></Empty>
  return <div className="stack loose">{(['done', 'now', 'planned'] as const).map((stage) => {
    const own = items.filter((i) => i.stage === stage)
    return !!own.length && <section key={stage} className="section"><header><h2>{STAGE[stage][1]}</h2><span className="soft small">{credits(uni, own.reduce((t, i) => t + i.course.credits, 0))}</span></header>
      <ul className="list">{own.map(({ course }) => {
        const lines = used.get(course.code) ?? []
        return <li key={course.code} className="degree-by"><CourseLink code={course.code} /><span className="soft small nums">{num(uni, course.credits)}</span>
          <span className="small">{lines.length ? lines.map((l) => <span key={l.key} className="degree-use"><Icon as={Check} size={13} />{l.req.label} <span className="soft">{l.group}</span></span>)
            : <span className="soft">{audit.lines.some((l) => !specific(l) && l.items.some((i) => i.course === course)) ? 'Credit total only' : 'Nothing yet'}</span>}</span></li>
      })}</ul></section>
  })}</div>
}
