'use client'
import { Pencil, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { DAYS, clock, siblings } from '../domain/timetable'
import type { Block, Day, Prefs } from '../domain/types'
import { Icon, IconButton, Modal } from './kit'
import { ProfScore } from './parts'
import { profOf, useUni } from './store'
import { minutes } from './TimetableFacts'

const WEEK: Day[] = [1, 2, 3, 4, 5]
export type Draft = Omit<Block, 'id'> & { id?: string }
export const NEW_BLOCK: Draft = { label: '', days: [], start: 540, end: 1020 }
const steps = (from: number, to: number, by = 30) => Array.from({ length: (to - from) / by + 1 }, (_, i) => from + i * by)
const days = (list: Day[]) => (list.length === 5 ? 'Every weekday' : [...list].sort().map((d) => DAYS[d]).join(', '))

/** Time the student is never free. Unlike a preference, no generated timetable crosses it. */
export function BlockForm({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const { change } = useUni()
  const [b, set] = useState(draft)
  const [tried, setTried] = useState(false)
  const name = useRef<HTMLInputElement>(null)
  useEffect(() => { name.current?.focus() }, [])
  const label = b.label.trim() || 'Busy'
  const noDay = !b.days.length
  const backwards = b.end <= b.start
  const save = () => {
    if (noDay || backwards) return setTried(true)
    const next: Block = { ...b, label, id: b.id ?? Date.now().toString(36) }
    change((p) => ({ ...p, blocks: b.id ? p.blocks.map((x) => (x.id === b.id ? next : x)) : [...p.blocks, next] }), `${label} ${b.id ? 'updated' : 'blocked off'}`)
    onClose()
  }
  const field = (key: 'start' | 'end', words: string) => (
    <label className="field grow"><span>{words}</span>
      <select className="select" value={b[key]} onChange={(e) => set({ ...b, [key]: Number(e.target.value) })}>
        {[...new Set([...steps(420, 1380), b[key]])].sort((x, y) => x - y).map((t) => <option key={t} value={t}>{clock(t)}</option>)}
      </select></label>
  )
  return <Modal title={b.id ? 'Edit commitment' : 'Block off time'} label={b.id ? 'Edit commitment' : 'Block off time'} width={440} onClose={onClose}
    footer={<><button type="submit" form="timetable-block" className="btn primary">{b.id ? 'Save changes' : 'Block this time'}</button>
      <button type="button" className="btn plain" onClick={onClose}>Cancel</button>
      {b.id && <button type="button" className="btn plain danger" style={{ marginInlineStart: 'auto' }} onClick={() => {
        change((p) => ({ ...p, blocks: p.blocks.filter((x) => x.id !== b.id) }), `${label} removed`)
        onClose()
      }}>Remove</button>}</>}>
    <form id="timetable-block" className="stack" style={{ gap: 18 }} noValidate onSubmit={(e) => { e.preventDefault(); save() }}>
      <label className="field"><span>What is it?</span>
        <input ref={name} className="input" value={b.label} maxLength={40} placeholder="Work, practice, commute" onChange={(e) => set({ ...b, label: e.target.value })} /></label>
      <fieldset className="field" aria-describedby={tried && noDay ? 'timetable-block-days' : undefined}><legend>Days</legend>
        <DayPills value={b.days} onChange={(d) => set({ ...b, days: d })} />
        {tried && noDay && <p id="timetable-block-days" className="error" role="alert">Pick at least one day.</p>}</fieldset>
      <div className="row top">{field('start', 'From')}{field('end', 'To')}</div>
      {backwards && <p className="error" role="alert">The end has to be later than the start.</p>}
    </form>
  </Modal>
}

const DayPills = ({ value, onChange }: { value: Day[]; onChange: (d: Day[]) => void }) => (
  <div className="timetable-days">{WEEK.map((d) => (
    <button key={d} type="button" className="pill" aria-pressed={value.includes(d)}
      onClick={() => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort())}>{DAYS[d]}</button>
  ))}</div>
)

export function Commitments({ onEdit }: { onEdit: (d: Draft) => void }) {
  const { profile } = useUni()
  return <section className="section" aria-labelledby="timetable-busy">
    <header><h2 id="timetable-busy">Commitments</h2><IconButton icon={Plus} label="Block off time" onClick={() => onEdit(NEW_BLOCK)} /></header>
    {profile.blocks.length
      ? <ul className="list">{profile.blocks.map((b) => (
        <li key={b.id}><button type="button" className="item timetable-row" onClick={() => onEdit(b)}>
          <i className="timetable-hatch" aria-hidden="true" />
          <span className="grow stack tight" style={{ gap: 0 }}><span className="strong clip"><span className="sr">Edit </span>{b.label}</span><span className="small soft">{days(b.days)}, {clock(b.start)} to {clock(b.end)}</span></span>
          <Icon as={Pencil} size={14} />
        </button></li>))}</ul>
      : <p className="soft small">Work, practice or a commute. Classes are kept clear of anything you block off.</p>}
  </section>
}

/** What the current preferences ask for, in a few words. */
export function wishes(p: Prefs, name: (id: string) => string | undefined): string[] {
  return [
    ...(p.daysOff.length ? [`${p.daysOff.map((d) => DAYS[d]).join(' and ')} off`] : []),
    ...(p.notBefore !== null ? [`Start at ${clock(p.notBefore)} or later`] : []),
    ...(p.notAfter !== null ? [`Done by ${clock(p.notAfter)}`] : []),
    ...(p.maxGap !== null ? [`Breaks up to ${minutes(p.maxGap)}`] : []),
    ...(p.travel ? ['Time to walk between buildings'] : []),
    ...(p.avoidFull ? ['Open sections only'] : []),
    ...p.instructors.flatMap((id) => (name(id) ? [`With ${name(id)}`] : [])),
  ]
}

export function Preferences() {
  const { uni, profile, term, change } = useUni()
  const { prefs } = profile
  const set = (next: Partial<Prefs>) => change((p) => ({ ...p, prefs: { ...p.prefs, ...next } }))
  const choice = (key: 'notBefore' | 'notAfter' | 'maxGap', label: string, any: string, values: number[], show: (n: number) => string) => (
    <label className="field"><span>{label}</span>
      <select className="select" value={prefs[key] ?? ''} onChange={(e) => set({ [key]: e.target.value ? Number(e.target.value) : null })}>
        <option value="">{any}</option>{[...new Set([...values, ...(prefs[key] === null ? [] : [prefs[key]])])].sort((a, b) => a - b).map((v) => <option key={v} value={v}>{show(v)}</option>)}
      </select></label>
  )
  // Only a course taught by more than one person leaves something to prefer.
  const taught = profile.plan.filter((p) => p.term === term.id).flatMap(({ code }) => {
    const ids = [...new Set(siblings(uni, code, term.id).filter((s) => s.status !== 'cancelled').flatMap((s) => s.instructor ?? []))]
    return ids.length > 1 ? [{ code, ids }] : []
  })
  return <div className="stack" style={{ gap: 18 }}>
    <fieldset className="field"><legend>Days off</legend><DayPills value={prefs.daysOff} onChange={(daysOff) => set({ daysOff })} /></fieldset>
    <div className="timetable-pair">
      {choice('notBefore', 'Start no earlier than', 'Any time', steps(510, 780), clock)}
      {choice('notAfter', 'Finish by', 'Any time', steps(840, 1260, 60), clock)}
    </div>
    {choice('maxGap', 'Longest break between classes', 'Any length', [30, 60, 90, 120, 180, 240], minutes)}
    <div className="stack tight">
      <label className="check"><input type="checkbox" checked={prefs.travel} onChange={(e) => set({ travel: e.target.checked })} />Leave time to walk between buildings</label>
      <label className="check"><input type="checkbox" checked={prefs.avoidFull} onChange={(e) => set({ avoidFull: e.target.checked })} />Skip sections marked full</label>
    </div>
    {taught.length > 0 && <fieldset className="field"><legend>Preferred professors</legend>
      {taught.map(({ code, ids }) => <div key={code} className="stack tight"><p className="small soft" id={`timetable-prof-${code}`}>{code}</p>
        <div role="group" aria-labelledby={`timetable-prof-${code}`}>{ids.map((id) => (
          <label key={id} className="check"><input type="checkbox" checked={prefs.instructors.includes(id)}
            onChange={() => set({ instructors: prefs.instructors.includes(id) ? prefs.instructors.filter((x) => x !== id) : [...prefs.instructors, id] })} />
            <span className="grow">{profOf(uni, id)?.name}</span><span className="small"><ProfScore id={id} course={code} /></span></label>
        ))}</div></div>)}
    </fieldset>}
  </div>
}
