'use client'
import { Plus, Search, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { hasReviews } from '../domain/reviews'
import { facts, type Found } from '../domain/discover'
import { search } from '../domain/search'
import { chain } from '../domain/roadmap'
import { check, clashes, components, running, siblings, when } from '../domain/timetable'
import type { Rule } from '../domain/types'
import { Demo, FitTag, Fold, Icon, IconButton, Menu, MiniWeek, Modal, Score, Tag } from './kit'
import { AddCourse, ProfScore, SaveCourse } from './parts'
import { counted, hours, levelText, similar, timesOf, strengths } from './exploreFacts'
import { courseOf, credits, plural, profOf, useUni } from './store'
import './CompareCourses.css'

const MOST = 4
const say = (r: Rule): string => ('course' in r ? r.course + (r.min ? ` (${r.min})` : '') : 'manual' in r ? r.manual : 'all' in r ? r.all.map(part).join(' and ') : 'any' in r ? r.any.map(part).join(' or ') : `${r.n} of ${r.of.map(say).join(', ')}`)
const part = (r: Rule) => ('course' in r || 'manual' in r ? say(r) : `(${say(r)})`)

/** `same` is what decides if the courses differ on this row. */
type Line = { label: string; note?: ReactNode; same: (x: Found) => string; cell: (x: Found) => ReactNode }

export function CompareCourses({ codes }: { codes: string[] }) {
  const { uni, term, ctx, go } = useUni()
  const list = [...new Set(codes)].slice(0, MOST).flatMap((c) => { const course = courseOf(uni, c); return course ? [facts(ctx, course)] : [] })
  const show = (next: string[]) => go({ compare: `courses:${next}` }, true)
  const close = () => go({ compare: undefined }, true)
  const now = list.map((x) => x.course.code)
  const best = strengths(list)
  const teach = (x: Found) => [...new Set(siblings(uni, x.course.code, term.id).flatMap((s) => (s.status !== 'cancelled' && s.instructor) || []))]
  const counts = (x: Found) => { const own = counted(ctx, x.course.code); return own.length ? own : x.helping }
  const exam = (x: Found) => x.course.syllabus?.parts.map((p) => `${p.name} ${p.weight}%`).join(', ')
  const none = (text: string) => <span className="soft">{text}</span>

  const rows: Line[] = [
    { label: 'Eligibility', same: (x) => x.fit.label, cell: (x) => <><FitTag fit={x.fit} />{x.fit.notes.map((n) => <p key={n} className="soft small">{n}</p>)}</> },
    { label: 'Counts toward', same: (x) => counts(x).map((l) => l.key).join(), cell: (x) => (counts(x).length ? <ul>{counts(x).map((l) => <li key={l.key}>{l.req.label}{!x.helping.includes(l) && <span className="soft small"> (already counted)</span>}</li>)}</ul> : none(ctx.audit ? 'Nothing specific you still need' : 'Add your degree to see')) },
    { label: `Your ${term.name} week`, same: (x) => timesOf(ctx, x).set.map((s) => s.id).join() || x.fitTimes.text, cell: (x) => <Times found={x} /> },
    { label: `Professors in ${term.name}`, same: (x) => teach(x).join(), cell: (x) => (teach(x).length ? <ul>{teach(x).map((id) => <li key={id} className="versus-prof"><button type="button" className="link" onClick={() => go({ compare: undefined, prof: id })}>{profOf(uni, id)?.name}</button> <ProfScore id={id} course={x.course.code} /></li>)}</ul>
      : none(components(uni, x.course.code, term.id).length ? 'Not announced' : uni.noSections ? 'Not in Pathway' : 'Not running')) },
    ...(hasReviews(uni) ? [{ label: 'Course rating', note: <Demo />, same: (x) => x.rating?.overall.toFixed(1) ?? '', cell: (x) => <Score of={x.rating} /> },
    { label: 'Difficulty', note: <Demo />, same: (x) => x.rating?.difficulty.toFixed(1) ?? '', cell: (x) => (x.rating ? <><span className="nums strong">{x.rating.difficulty.toFixed(1)}</span> <span className="soft small">of 5, {plural(x.rating.count, 'review')}</span></> : none('Unknown')) }] satisfies Line[] : []),
    { label: 'Hours a week', same: (x) => hours(x)?.text ?? '', cell: (x) => { const h = hours(x); return h ? <><span className="nums strong">{h.text}</span><p className="soft small">From {h.from}</p></> : none('Unknown') } },
    { label: 'Grading', same: (x) => exam(x) ?? '', cell: (x) => (exam(x) ? <><p>{exam(x)}</p><p className="soft small">{x.course.syllabus!.from}</p></> : none('Unknown')) },
    { label: 'Prerequisites', same: (x) => (x.course.prereq ? say(x.course.prereq) : ''), cell: (x) => (x.course.prereq ? say(x.course.prereq) : none('None')) },
    { label: 'Helps you get into', same: (x) => chain(uni, x.course.code).unlocks.join(), cell: (x) => chain(uni, x.course.code).unlocks.join(', ') || none('No later course here') },
    { label: 'Credits', same: (x) => String(x.course.credits), cell: (x) => credits(uni, x.course.credits) },
    { label: 'Level', same: (x) => String(x.course.level), cell: (x) => levelText(x.course.level) },
    { label: uni.groupLabel, same: (x) => x.course.group ?? '', cell: (x) => x.course.group ?? none('None') },
  ]
  const differ = rows.filter((r) => new Set(list.map(r.same)).size > 1 || list.length < 2)
  const alike = rows.filter((r) => !differ.includes(r))
  const table = (lines: Line[], head: boolean) => (
    <table className="versus" role="table" aria-label={head ? 'Where these courses differ' : 'What these courses share'} style={{ '--n': list.length } as React.CSSProperties}>
      <thead role="rowgroup" className={head ? undefined : 'sr'}>
        <tr role="row" className="versus-codes"><td role="cell" />{list.map((x) => <th key={x.course.code} role="columnheader" scope="col">
          <div className="row"><span className="code">{x.course.code}</span>{head && <IconButton icon={X} size={14} label={`Remove ${x.course.code} from the comparison`} disabled={list.length < 2} onClick={() => show(now.filter((c) => c !== x.course.code))} />}</div></th>)}</tr>
        {head && <tr role="row"><td role="cell" />{list.map((x) => <td key={x.course.code} role="cell">
          <button type="button" className="versus-name" onClick={() => go({ compare: undefined, course: x.course.code, prof: undefined })}>{x.course.title}</button>
          <div className="versus-do"><AddCourse course={x.course} /><SaveCourse code={x.course.code} /></div>
          {!!best.get(x.course.code)?.length && <ul className="versus-best">{best.get(x.course.code)!.map((b) => <li key={b}>{b}</li>)}</ul>}</td>)}</tr>}
      </thead>
      <tbody role="rowgroup">{lines.map((r) => <tr key={r.label} role="row"><th role="rowheader" scope="row">{r.label} {r.note}</th>{list.map((x) => <td key={x.course.code} role="cell">{r.cell(x)}</td>)}</tr>)}</tbody>
    </table>
  )
  return <Modal className="versus-modal" title="Compare courses" label="Compare courses" width={[0, 640, 820, 1040, 1200][list.length] || 640} onClose={close}
    actions={list.length < MOST && <AddTo codes={now} add={(c) => show([...now, c])} />}>
    {!list.length && <p>Pathway does not have those courses for {uni.short}. Add one to start.</p>}
    {list.length === 1 && <Suggest codes={now} add={(c) => show([...now, c])} />}
    {list.length > 0 && <div className="versus-scroll" data-n={list.length} tabIndex={0} role="region" aria-label="Comparison">{table(differ, true)}</div>}
    {alike.length > 0 && <Fold summary={`Same for ${list.length === 2 ? 'both' : 'all'}: ${alike.map((r, i) => (i ? r.label.toLowerCase() : r.label)).join(', ')}`}><div className="versus-scroll" data-n={list.length} tabIndex={0} role="region" aria-label="Shared details">{table(alike, false)}</div></Fold>}
  </Modal>
}

function Times({ found: x }: { found: Found }) {
  const { uni, profile, term, ctx } = useUni()
  const { mine, set } = timesOf(ctx, x)
  const rest = running(uni, profile, term.id, x.course.code)
  const bad = mine ? set.filter((s) => clashes(check(ctx, s, rest))).map((s) => s.id) : []
  const state = bad.length ? 'clash' : mine ? 'mine' : x.fitTimes.state
  return <><Tag tone={({ mine: 'good', fits: 'good', clash: 'bad', unknown: 'warn', none: 'none' } as const)[state]}>{{ mine: 'In your timetable', fits: 'Fits', clash: 'Conflict', unknown: 'Times not announced', none: uni.noSections ? 'No class times' : 'Not available' }[state]}</Tag>
    {set.length > 0 && <MiniWeek profile={profile} sections={mine ? [...rest, ...set] : rest} ghost={mine ? [] : set} blocks={profile.blocks} bad={bad} tall={72} />}
    {set.length ? set.map((s) => <p key={s.id} className="soft small">{s.code}, {when(s)}</p>) : <p className="soft small">{x.fitTimes.text}</p>}</>
}

function useAll() {
  const { uni, ctx } = useUni()
  return uni.courses.map((c) => facts(ctx, c))
}
function Suggest({ codes, add }: { codes: string[]; add: (code: string) => void }) {
  const { ctx } = useUni()
  const list = similar(ctx, codes, useAll()).slice(0, 3)
  return <section className="section"><h2>What do you want to compare it with?</h2>
    <div className="pills">{list.map((x) => <button key={x.course.code} type="button" className="pill" onClick={() => add(x.course.code)}><Icon as={Plus} size={13} /><span className="clip">{x.course.code} {x.course.title}</span></button>)}</div>
  </section>
}
function AddTo({ codes, add }: { codes: string[]; add: (code: string) => void }) {
  const { uni, ctx, term } = useUni()
  const [q, setQ] = useState('')
  const all = useAll()
  const list = (q.trim() ? search(uni, q, term.id).filter((c) => !codes.includes(c.code)) : similar(ctx, codes, all).map((x) => x.course)).slice(0, 7)
  return <Menu trigger={<><Icon as={Plus} />Add a course</>}>
    <label className="versus-find"><Icon as={Search} size={14} /><span className="sr">Find a course to compare</span><input value={q} placeholder="Code, topic or professor" onChange={(e) => setQ(e.target.value)} /></label>
    <h3>{q.trim() ? 'Matches' : 'Similar or saved'}</h3>
    {list.map((c) => <button key={c.code} type="button" onClick={() => { setQ(''); add(c.code) }}><span className="code">{c.code}</span><span className="clip">{c.title}</span></button>)}
    {!list.length && <p className="soft small versus-none">{q.trim() ? `Nothing matches "${q.trim()}".` : 'Type to find a course.'}</p>}
  </Menu>
}
