'use client'
import { Pencil, Search, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { helps } from '../domain/audit'
import { parseHistory } from '../domain/history'
import { search } from '../domain/search'
import type { Attempt, University } from '../domain/types'
import { Empty, Icon, IconButton, Note, Segmented, Tag } from './kit'
import { courseOf, credits, plural, useUni } from './store'

type Row = Attempt & { line?: string; issue?: string }
const TERM = /\b(Fall|January|Winter|Spring|Summer) 20\d\d\b/i
const ORDER = ['january', 'winter', 'spring', 'summer', 'fall']
const rank = (term = '') => { const [s, y] = term.toLowerCase().split(' '); return Number(y ?? 0) * 10 + ORDER.indexOf(s) }

/** Terms a student could already have taken courses in, newest first. */
function pastTerms(uni: University) {
  const seasons = [...new Set(uni.terms.map((t) => t.name.split(' ')[0]))]
  const next = rank(uni.terms[0].name)
  const year = Number(uni.terms[0].name.split(' ')[1])
  return Array.from({ length: 7 }, (_, i) => year - i).flatMap((y) => seasons.map((s) => `${s} ${y}`)).filter((t) => rank(t) < next).sort((a, b) => rank(b) - rank(a))
}
const read = (uni: University, text: string): Row[] => parseHistory(uni, text).map((r) => {
  const term = TERM.exec(r.line)?.[0].toLowerCase().replace(/^./, (c) => c.toUpperCase())
  return { ...r, ...(term && { term }) }
})
/** Drops what only the check needs, and the grade of a course that has none yet. */
const toAttempt = ({ code, grade, status, term }: Row): Attempt => ({ code, status, ...(status === 'done' && grade && { grade }), ...(term && { term }) })
const doubt = (uni: University, r: Row) => !courseOf(uni, r.code) ? 'Not among the courses Pathway has, so it will not count' : r.status === 'done' && !r.grade ? r.issue ?? 'No grade found' : r.issue

export function SetupHistory({ onReview }: { /** Told when a pasted list is waiting to be confirmed. */ onReview?: (waiting: boolean) => void }) {
  const { uni, profile, term, audit, change } = useUni()
  const [how, setHow] = useState<'paste' | 'pick'>('paste')
  const [text, setText] = useState('')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [query, setQuery] = useState('')
  const review = useRef<HTMLHeadingElement>(null)

  useEffect(() => onReview?.(!!rows), [rows, onReview])

  const inspect = (value: string) => {
    if (!value.trim()) return
    setRows(read(uni, value))
    requestAnimationFrame(() => review.current?.focus())
  }
  const confirm = () => {
    const next = rows!.map(toAttempt)
    change((p) => ({ ...p, attempts: [...p.attempts.filter((a) => !next.some((n) => n.code === a.code)), ...next] }), `${plural(next.length, 'course')} added to your record`)
    setRows(null)
    setText('')
  }
  const add = (code: string, status: Attempt['status']) =>
    change((p) => ({ ...p, attempts: [...p.attempts, { code, status }] }), `${code} added as ${status === 'done' ? 'completed' : 'in progress'}`)
  const open = (query.trim() ? search(uni, query, term.id) : [...uni.courses].sort((a, b) =>
    Number(!!audit?.lines.some((l) => helps(l, b) && l.req.kind === 'credits' && !!l.req.match.codes)) - Number(!!audit?.lines.some((l) => helps(l, a) && l.req.kind === 'credits' && !!l.req.match.codes)) || a.level - b.level))
    .filter((c) => !profile.attempts.some((a) => a.code === c.code))

  return (
    <div className="stack loose">
      {rows ? (
        <section className="section" aria-labelledby="setup-check">
          <header><h2 id="setup-check" ref={review} tabIndex={-1}>{plural(rows.length, 'course')} found. Is this right?</h2></header>
          {rows.some((r) => doubt(uni, r)) && <Note tone="warn">{plural(rows.filter((r) => doubt(uni, r)).length, 'line needs', 'lines need')} a look. You can still add them as they are.</Note>}
          <Rows uni={uni} rows={rows} check
            onEdit={(i, next) => setRows(rows.map((r, n) => (n === i ? { ...r, ...next, issue: undefined } : r)))}
            onRemove={(i) => setRows(rows.length > 1 ? rows.filter((_, n) => n !== i) : null)} />
          <div className="row wrap"><button type="button" className="btn primary" onClick={confirm}>Add {plural(rows.length, 'course')}</button><button type="button" className="btn" onClick={() => setRows(null)}>Back to the text</button></div>
        </section>
      ) : (
        <section className="section" aria-label="Add courses">
          <Segmented label="How to add courses" value={how} onChange={setHow} options={[{ value: 'paste', label: 'Paste a list' }, { value: 'pick', label: 'Pick from the catalogue' }]} />
          {how === 'paste' ? <form className="stack" onSubmit={(e) => { e.preventDefault(); inspect(text) }}>
            <label className="field"><span>Your courses, one on each line</span>
              <textarea className="textarea setup-paste" rows={7} value={text} aria-describedby="setup-how" placeholder={uni.sample.paste.split('\n').slice(0, 3).join('\n')} spellCheck={false}
                onChange={(e) => setText(e.target.value)} /></label>
            <p id="setup-how" className="small soft">Code first, then the grade or "in progress". A term such as {pastTerms(uni)[1]} is read too. {uni.gradeHint} Leave out your name and student number.</p>
            <div className="row wrap"><button type="submit" className="btn primary" disabled={!text.trim()}>Read my courses</button>
              <button type="button" className="btn plain" onClick={() => { setText(uni.sample.paste); inspect(uni.sample.paste) }}>Try it with a sample record</button></div>
          </form> : <div className="stack">
            <label className="setup-find"><Icon as={Search} /><span className="sr">Find a course to add</span><input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Code, title or topic" /></label>
            {open.length ? <ul className="list">{open.slice(0, 6).map((c) => (
              <li key={c.code} className="item setup-pick"><span className="grow"><span className="code">{c.code}</span> {c.title}<span className="small soft setup-sub">{credits(uni, c.credits)}, {c.dept}</span></span>
                <button type="button" className="btn" onClick={() => add(c.code, 'done')}>Completed<span className="sr"> {c.code}</span></button><button type="button" className="btn" onClick={() => add(c.code, 'now')}>Taking it now<span className="sr"> {c.code}</span></button></li>
            ))}</ul> : <Empty title="No course like that"><p>Check the code, or search by title. Pathway has {uni.courses.length} {uni.short} courses so far.</p></Empty>}
          </div>}
        </section>
      )}

      {!!profile.attempts.length && <section className="section" aria-labelledby="setup-record">
        <header><h2 id="setup-record">On your record</h2><span className="count">{plural(profile.attempts.length, 'course')}</span></header>
        <Rows uni={uni} rows={profile.attempts}
          onEdit={(i, next) => change((p) => ({ ...p, attempts: p.attempts.map((a, n) => (n === i ? toAttempt({ ...a, ...next }) : a)) }))}
          onRemove={(i) => change((p) => ({ ...p, attempts: p.attempts.filter((_, n) => n !== i) }), `${profile.attempts[i].code} removed from your record`)} />
        <label className="check setup-full"><input type="checkbox" checked={profile.complete} aria-describedby="setup-full" onChange={(e) => { const complete = e.target.checked; change((p) => ({ ...p, complete })) }} />This is everything I have taken</label>
        <p id="setup-full" className="small soft">When this is off, a prerequisite that is not listed shows as "check" instead of "missing".</p>
      </section>}
    </div>
  )
}

function Rows({ uni, rows, check, onEdit, onRemove }: { uni: University; rows: Row[]; check?: boolean; onEdit: (i: number, next: Partial<Row>) => void; onRemove: (i: number) => void }) {
  const [editing, setEditing] = useState<string | null>(null)
  const terms = [...new Set(rows.map((r) => r.term))].sort((a, b) => rank(b) - rank(a))
  return <div className="stack">{terms.map((t) => (
    <div key={t ?? 'none'}>
      {(terms.length > 1 || t) && <h3 className="setup-term">{t ?? 'Term not given'}</h3>}
      <ul className="list">{rows.map((r, i) => {
        if (r.term !== t) return null
        const course = courseOf(uni, r.code)
        const why = check && doubt(uni, r)
        const on = editing === `${r.code} ${i}`
        return <li key={`${r.code} ${i}`} className="setup-row">
          <div className="item">
            <span className="grow"><span className="code">{r.code}</span> <span className={course ? undefined : 'soft'}>{course?.title ?? (r.line ? `from "${r.line}"` : 'Not among the courses Pathway has')}</span>
              {why && <span className="setup-sub"><Tag tone="warn">{why}</Tag></span>}</span>
            <span className="nums small">{r.status === 'now' ? 'In progress' : r.grade ?? 'No grade'}</span>
            <IconButton icon={Pencil} label={`Edit ${r.code}`} aria-expanded={on} onClick={() => setEditing(on ? null : `${r.code} ${i}`)} />
            <IconButton icon={Trash2} label={`Remove ${r.code}`} onClick={() => { setEditing(null); onRemove(i) }} />
          </div>
          {on && <div className="setup-edit">
            <label className="field"><span>Status</span><select className="select" value={r.status} onChange={(e) => onEdit(i, { status: e.target.value as Attempt['status'] })}><option value="done">Completed</option><option value="now">In progress</option></select></label>
            {r.status === 'done' && <label className="field"><span>Grade</span>{uni.letters
              ? <select className="select" value={r.grade ?? ''} onChange={(e) => onEdit(i, { grade: e.target.value || undefined })}><option value="">Not given</option>{uni.letters.toReversed().map((l) => <option key={l}>{l}</option>)}</select>
              : <input className="input" inputMode="numeric" placeholder="0 to 100" value={r.grade ?? ''} onChange={(e) => { const v = e.target.value.trim(); if (/^\d{0,3}$/.test(v) && Number(v) <= 100) onEdit(i, { grade: v || undefined }) }} />}</label>}
            <label className="field"><span>Term</span><select className="select" value={r.term ?? ''} onChange={(e) => onEdit(i, { term: e.target.value || undefined })}><option value="">Not given</option>{[...new Set([...(r.term ? [r.term] : []), ...pastTerms(uni)])].map((x) => <option key={x}>{x}</option>)}</select></label>
            <button type="button" className="btn" onClick={() => setEditing(null)}>Done</button>
          </div>}
        </li>
      })}</ul>
    </div>
  ))}</div>
}
