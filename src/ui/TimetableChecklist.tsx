'use client'
import { CalendarArrowDown, Copy, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { toICS } from '../domain/ics'
import { planIssues } from '../domain/roadmap'
import { eligibility } from '../domain/rules'
import { when } from '../domain/timetable'
import type { Section } from '../domain/types'
import { FitTag, Fold, Icon, IconButton, Modal, Tag, type Tone } from './kit'
import { courseOf, plural, profOf, sectionsOf, useUni } from './store'
import { COMPONENTS } from './parts'
import { conflicts, continuing, missingParts, nice } from './TimetableFacts'
import type { Picked } from './TimetableInspector'

/** The last stop before the registrar: what is still unsettled, the codes to type in, and a calendar file. */
export function TimetableChecklist({ shown, onFix }: { shown: Section[]; onFix: (p: Picked) => void }) {
  const { uni, profile, term, go, ctx } = useUni()
  const [said, setSaid] = useState('')
  const [manual, setManual] = useState('')
  const mine = profile.plan.filter((p) => p.term === term.id)
  const timed = shown.filter((s) => Array.isArray(s.meetings))
  const official = (s: Section) => (s.officialId === s.code ? s.code : `${s.code}, class number ${s.officialId}`)

  const todo: { tone: Tone; text: string; more?: string; code?: string }[] = [
    ...conflicts(uni, shown, profile.blocks).map(({ a, b, block }) => ({ tone: 'bad' as const, text: `${a.course} ${a.code} overlaps ${b ? `${b.course} ${b.code}` : block!.label}`, code: a.course })),
    ...mine.flatMap((p) => {
      const missing = missingParts(uni, p)
      const list = sectionsOf(uni, p.sections)
      return [
        ...(missing.length ? [{ tone: 'warn' as const, text: `${p.code} still needs a ${missing.map((c) => (COMPONENTS[c] ?? c).toLowerCase()).join(' and a ')}`, code: p.code }] : []),
        ...list.filter((s) => s.status === 'cancelled').map((s) => ({ tone: 'bad' as const, text: `${p.code} ${s.code} is cancelled`, code: p.code })),
        ...list.filter((s) => s.status === 'full').map((s) => ({ tone: 'warn' as const, text: `${p.code} ${s.code} is full`, code: p.code })),
        ...list.filter((s) => s.meetings === 'tba').map((s) => ({ tone: 'warn' as const, text: `${p.code} ${s.code} has no announced time, so it may still overlap`, code: p.code })),
      ]
    }),
    ...planIssues(ctx).filter((i) => i.term === term.id && i.tone !== 'info').map((i) => {
      // The first sentence is the problem. What follows can list every prerequisite.
      const [, text = i.text, more] = /^(.+?)\. (.+)$/s.exec(i.text) ?? []
      return { tone: i.tone, text, more }
    }),
    ...continuing(ctx).map((a) => ({ tone: 'warn' as const, text: `${a.code} runs all year and its ${term.name} time is not in this data` })),
  ]
  const put = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setManual('')
      setSaid(`${what} copied`)
    } catch {
      setManual(text)
      setSaid('Your browser refused the copy. Select the text below instead.')
    }
  }
  const list = mine.flatMap((p) => sectionsOf(uni, p.sections).map((s) => `${p.code} ${official(s)}`)).join('\n')
  const ics = () => toICS(uni, uni.terms, timed, new Date())
  const download = () => {
    const url = URL.createObjectURL(new Blob([ics()], { type: 'text/calendar' }))
    Object.assign(document.createElement('a'), { href: url, download: `pathway-${uni.id}-${term.id}.ics` }).click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }
  const preview = process.env.NEXT_PUBLIC_PREVIEW === '1'

  return <Modal width={680} title={`Take ${term.name} to ${uni.registrar.name}`} label={`Take ${term.name} to ${uni.registrar.name}`} onClose={() => go({ checklist: undefined }, true)}
    footer={<><a className="btn primary" href={uni.registrar.url} target="_blank" rel="noreferrer">Open {uni.registrar.name}<Icon as={ExternalLink} size={14} /><span className="sr">(new tab)</span></a>
      <button type="button" className="btn" disabled={!list} onClick={() => put(list, 'Section codes')}><Icon as={Copy} />Copy all codes</button>
      {preview ? <button type="button" className="btn" disabled={!timed.length} onClick={() => put(ics(), 'Calendar file text')}><Icon as={CalendarArrowDown} />Copy calendar file</button>
        : <button type="button" className="btn" disabled={!timed.length} onClick={download}><Icon as={CalendarArrowDown} />Download calendar</button>}</>}>
    <p className="soft">Nothing is booked until you choose these sections in {uni.registrar.name}. Times and seats are from {nice(uni.dataAsOf)}.</p>
    <section className="section" aria-labelledby="timetable-todo">
      <header><h2 id="timetable-todo">{todo.length ? 'Settle First' : 'Ready'}</h2></header>
      {todo.length ? <ul className="list">{todo.map((t) => <li key={t.text} className="item"><span className="grow"><Tag tone={t.tone}>{t.text}</Tag>{t.more && <Fold summary="See why"><p className="small soft">{t.more}</p></Fold>}</span>
        {t.code && <button type="button" className="link" onClick={() => onFix({ code: t.code! })}>Fix<span className="sr"> {t.code}</span></button>}</li>)}</ul>
        : <Tag tone={mine.length ? 'good' : 'none'}>{mine.length ? 'Every course has its sections and nothing overlaps' : `No courses planned for ${term.name}`}</Tag>}
    </section>
    {mine.length > 0 && <section className="section" aria-labelledby="timetable-codes">
      <header><h2 id="timetable-codes">What to Enter</h2></header>
      <ul className="list">{mine.map((p) => { const fit = eligibility(uni, courseOf(uni, p.code)!, profile, term.id); return <li key={p.code} className="timetable-enter">
        <div className="between"><span><span className="code">{p.code}</span> {courseOf(uni, p.code)?.title}</span>{fit.status !== 'eligible' && <FitTag fit={fit} />}</div>
        {sectionsOf(uni, p.sections).map((s) => <div key={s.id} className="row">
          <span className="grow"><span className="strong nums">{official(s)}</span> <span className="soft small">{when(s)}{s.instructor && `, ${profOf(uni, s.instructor)?.name}`}</span></span>
          <IconButton icon={Copy} label={`Copy ${p.code} ${s.code}`} onClick={() => put(s.officialId, `${p.code} ${s.code}`)} />
        </div>)}
        {!p.sections.length && <p className="soft small">No sections chosen</p>}
      </li> })}</ul>
    </section>}
    <p className="small soft">The calendar file doesn't skip holidays or reading week{shown.length > timed.length ? `, and ${plural(shown.length - timed.length, 'section')} without a set time ${shown.length - timed.length === 1 ? 'is' : 'are'} left out` : ''}.</p>
    <p role="status" className={said ? 'small strong' : 'sr'}>{said}</p>
    {manual && <textarea className="textarea" aria-label="Text to copy" readOnly rows={6} value={manual} onFocus={(e) => e.target.select()} />}
  </Modal>
}
