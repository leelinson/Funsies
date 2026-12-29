'use client'
import { Check, Minus, Plus, Trash2 } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { hasReviews } from '../domain/reviews'
import { deleteVariation } from '../domain/edit'
import { clock, generate, when } from '../domain/timetable'
import type { Section } from '../domain/types'
import { Empty, Fold, Icon, IconButton, MiniWeek, Note, Tag, usePhone, useWide } from './kit'
import { plural, profOf, useUni } from './store'
import { codes, differences, minutes, options, same, tradeoff, type Option } from './TimetableFacts'
import { Commitments, Preferences, wishes, type Draft } from './TimetablePrefs'
import { Week } from './Week'

/** Every way to take these courses, worked out again as preferences change, next to the timetable in use. */
export function TimetableOptions({ onEdit }: { onEdit: (d: Draft) => void }) {
  const { uni, profile, term, change, open, ctx } = useUni()
  const phone = usePhone()
  const later = useDeferredValue(ctx)
  const result = useMemo(() => generate(later), [later])
  const all = useMemo(() => options(later, result.schedules), [later, result])
  const [left, setLeft] = useState('now')
  const [right, setRight] = useState<string>()
  const now = all[0]
  const planned = profile.plan.filter((p) => p.term === term.id)
  if (!planned.length) return <Empty title={`Nothing to arrange in ${term.name} yet`}>
    <p>Add the courses you want to take. Pathway then works out every way their sections fit together.</p>
    <button type="button" className="btn primary" onClick={() => open('explore')}>Find courses</button>
  </Empty>

  const rows = all.filter((o) => o !== now || now.sections.length)
  // Only finished timetables are fair to weigh against each other.
  const fair = rows.filter((o) => !o.unplaced.length && !o.conflicts.length && !o.unknown.length)
  const a = all.find((o) => o.id === left) ?? now
  const b = all.find((o) => o.id === right && o !== a) ?? all.find((o) => o !== a && !same(o.sections, a.sections)) ?? all.find((o) => o !== a)
  const use = (o: Option) => change(o.use!, o.kind === 'saved' ? `Switched to ${o.name}` : `Your timetable is now "${o.name}"`)
  const asked = wishes(profile.prefs, (id) => profOf(uni, id)?.name)
  const locked = planned.filter((p) => p.locked)

  return <div className="timetable-compare">
    <aside className="stack loose" aria-label="What to look for">
      {phone ? <Fold summary={<>Preferences and commitments<span className="count">{asked.length + profile.blocks.length}</span></>}><div className="stack loose" style={{ paddingTop: 12 }}><Preferences /><Commitments onEdit={onEdit} /></div></Fold>
        : <section className="section" aria-labelledby="timetable-prefs"><header><h2 id="timetable-prefs">Preferences</h2></header><Preferences /></section>}
      {!phone && <Commitments onEdit={onEdit} />}
      <p className="small soft">Preferences are met when they can be. Commitments and locked courses always are.{locked.length > 0 && ` Locked: ${locked.map((p) => p.code).join(', ')}.`}</p>
    </aside>

    <div className="stack loose timetable-results">
      <section className="section" aria-labelledby="timetable-found">
        <header role="status"><h2 id="timetable-found">{result.schedules.length ? `${plural(result.schedules.length, 'timetable')} worth a look` : 'No timetable fits yet'}</h2></header>
        {!result.complete && <Note tone="warn">{result.schedules.length
          ? 'There were too many combinations to check them all, so a slightly better one may exist.'
          : 'There were too many combinations to check them all, so one that fits may still exist.'}</Note>}
        {!result.schedules.length && <Nothing problems={result.problems} fixes={result.fixes} />}
        {rows.length > 0 && <table className="timetable-table">
          <thead><tr><th scope="col">Timetable</th><th scope="col">Class days</th><th scope="col">Starts</th><th scope="col">Ends</th><th scope="col">Between classes</th>{hasReviews(uni) && <th scope="col">Demo teaching</th>}<th scope="col"><span className="sr">Choose</span></th></tr></thead>
          <tbody>{rows.map((o) => {
            const on = o !== now && same(o.sections, now.sections)
            const { good, cost } = fair.includes(o) ? tradeoff(o, fair) : { good: [], cost: [] }
            const m = o.metrics
            return <tr key={o.id} className={b?.id === o.id ? 'on' : undefined}>
              <th scope="row"><div className="timetable-option">
                <MiniWeek profile={profile} sections={o.sections} blocks={profile.blocks} bad={o.conflicts.flatMap((c) => [c.a.id, c.b?.id ?? ''])} tall={64} />
                <div className="stack tight">
                  <button type="button" className="timetable-name" aria-pressed={b?.id === o.id} onClick={() => { if (o.id === left) setLeft('now'); setRight(o.id) }}>{o.name}{o.kind === 'saved' && <span className="soft"> (saved)</span>}</button>
                  <Points icon={Plus} words={good.slice(0, 2)} label="Gains" /><Points icon={Minus} words={cost.slice(0, 2)} label="Costs" />
                  <Problems of={o} />
                </div>
              </div></th>
              <td data-label="Class days">{m.days}</td>
              <td data-label="Starts">{m.earliest === null ? 'Not set' : clock(m.earliest)}</td>
              <td data-label="Ends">{m.latest === null ? 'Not set' : clock(m.latest)}</td>
              <td data-label="Between classes">{minutes(m.gaps)}</td>
              {hasReviews(uni) && <td data-label="Demo teaching">{o.rating === null ? <span className="soft">No reviews</span> : `${o.rating.toFixed(1)} of 5`}</td>}
              <td className="timetable-act">{o === now ? null : <span className="row">{on ? <Tag tone="good" icon={Check}>In use</Tag> : <button type="button" className="btn" onClick={() => use(o)}>Use<span className="sr"> {o.name}</span></button>}
                {o.kind === 'saved' && <IconButton icon={Trash2} label={`Delete ${o.name}`} onClick={() => change(deleteVariation(o.id), `${o.name} deleted`)} />}</span>}</td>
            </tr>
          })}</tbody>
        </table>}
      </section>
      {b && rows.length > 1 && <SideBySide all={rows} a={rows.includes(a) ? a : rows.find((o) => o !== b)!} b={b} onA={setLeft} onB={setRight} use={use} />}
    </div>
  </div>
}

const Points = ({ icon, words, label }: { icon: typeof Plus; words: string[]; label: string }) =>
  words.length ? <span className="timetable-point small"><Icon as={icon} size={13} /><span><span className="sr">{label}: </span>{words.join('. ')}</span></span> : null

function Problems({ of: o }: { of: Option }) {
  return <>
    {o.conflicts.length > 0 && <Tag tone="bad">{plural(o.conflicts.length, 'overlap')}</Tag>}
    {o.unplaced.length > 0 && <Tag tone="warn">Sections missing for {o.unplaced.join(', ')}</Tag>}
    {o.unknown.length > 0 && <Tag tone="warn">Time not announced: {o.unknown.join(', ')}</Tag>}
    {o.misses.length > 0 && <Tag tone="warn">{o.misses.slice(0, 2).join('. ')}{o.misses.length > 2 && `, and ${o.misses.length - 2} more`}</Tag>}
  </>
}

function Nothing({ problems, fixes }: { problems: string[]; fixes: ReturnType<typeof generate>['fixes'] }) {
  const { change } = useUni()
  return <div className="stack">
    {problems.map((p) => <Tag key={p} tone="bad">{p}</Tag>)}
    {fixes.length ? <><p>Any one of these makes it work. You choose what gives.</p>
      <div className="row wrap">{fixes.map((f) => <button key={f.label} type="button" className="btn" onClick={() => change(f.apply, `Done: ${f.label}`)}>{f.label}</button>)}</div></>
      : <p className="soft">No single change makes this work. Try two, such as a commitment and a locked course.</p>}
  </div>
}

function SideBySide({ all, a, b, onA, onB, use }: { all: Option[]; a: Option; b: Option; onA: (id: string) => void; onB: (id: string) => void; use: (o: Option) => void }) {
  const { uni, profile } = useUni()
  const wide = useWide()
  const changes = differences(a.sections, b.sections)
  // An empty meeting at each end, hidden by the CSS, gives both weeks the same hours so they can be read across.
  const both = [a, b].flatMap((o) => (o.metrics.days ? [o.metrics.earliest!, o.metrics.latest!] : []))
  const ghost: Section[] = both.length ? [{ id: 'range', course: '', term: '', comp: '', code: '', officialId: '', status: 'open', meetings: [Math.min(...both), Math.max(...both)].map((t) => ({ day: 1, start: t, end: t })) }] : []
  const who = (list: Option['sections']) => [...new Set(list.flatMap((s) => profOf(uni, s.instructor)?.name ?? []))].join(' and ')
  const column = (o: Option, other: Option, label: string, onPick: (id: string) => void) => <div className="stack">
    <label><span className="sr">{label}</span><select className="select strong" value={o.id} onChange={(e) => onPick(e.target.value)}>
      {all.filter((x) => x !== other).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
    </select></label>
    {!wide ? <MiniWeek profile={profile} sections={o.sections} ghost={ghost} blocks={profile.blocks} tall={180} />
      : <Week profile={profile} sections={o.sections} ghost={ghost} blocks={profile.blocks} bad={o.conflicts.flatMap((c) => [c.a.id, c.b?.id ?? ''])} />}
  </div>
  return <section className="section timetable-side" aria-labelledby="timetable-side">
    <header><h2 id="timetable-side">Side by side</h2>{b.use && !same(b.sections, all[0].sections) && <button type="button" className="btn primary" onClick={() => use(b)}>Use {b.kind === 'saved' ? b.name : 'the one on the right'}</button>}</header>
    <div className="timetable-two">{column(a, b, 'Timetable on the left', onA)}{column(b, a, 'Timetable on the right', onB)}</div>
    {changes.length ? <div className="stack tight"><h3>What changes from left to right</h3>
      <ul className="list">{changes.map((c) => <li key={c.code} className="item timetable-change">
        <span className="code">{c.code}</span>
        <span className="grow">{c.from.length ? <>{codes(c.from)}<span className="small soft block">{c.from.map(when).join('; ')}{who(c.from) && `, ${who(c.from)}`}</span></> : <span className="soft">Not chosen</span>}</span>
        <span className="soft small">becomes</span>
        <span className="grow">{c.to.length ? <>{codes(c.to)}<span className="small soft block">{c.to.map(when).join('; ')}{who(c.to) && `, ${who(c.to)}`}</span></> : <span className="soft">Not chosen</span>}</span>
      </li>)}</ul></div>
      : <p className="soft">Both use the same sections.</p>}
  </section>
}
