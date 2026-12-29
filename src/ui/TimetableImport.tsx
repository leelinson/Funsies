'use client'
import { useRef, useState } from 'react'
import { bringTimes } from '../domain/edit'
import { fromICS, parseSchedule, type Schedule } from '../domain/schedule'
import { when } from '../domain/timetable'
import { Modal, Note } from './kit'
import { courseOf, plural, useUni } from './store'

/** Class times the student brings, for a university whose timetable Pathway may not read. */
export function TimetableImport({ onClose }: { onClose: () => void }) {
  const { uni, term, change } = useUni()
  const [text, setText] = useState('')
  const [found, setFound] = useState<Schedule | null>(null)
  const [problem, setProblem] = useState('')
  const review = useRef<HTMLParagraphElement>(null)
  const count = new Set(found?.sections.map((s) => s.course)).size

  const read = (value: string) => {
    const next = parseSchedule(uni, term, value)
    if (!next.sections.length) return setProblem(next.unread[0] ? `${next.unread[0]}. No class times were found.` : 'No class times were found. Include the course code, the days and the times.')
    setProblem('')
    setFound(next)
    requestAnimationFrame(() => review.current?.focus())
  }
  const upload = async (file?: File) => {
    if (!file) return
    const body = await file.text()
    read(body.includes('BEGIN:VCALENDAR') ? fromICS(body, uni.timeZone, term) : body)
  }
  const save = () => {
    change(bringTimes(uni, term.id, found!.sections), `Class times added for ${plural(count, 'course')}`)
    onClose()
  }
  const title = `Add your ${term.name} class times`
  return <Modal title={title} label={title} width={560} onClose={onClose} footer={found
    ? <><button type="button" className="btn primary" onClick={save}>Add {plural(count, 'course')} to my week</button><button type="button" className="btn plain" onClick={() => setFound(null)}>Back to the text</button></>
    : <><button type="submit" form="timetable-import" className="btn primary" disabled={!text.trim()}>Read my class times</button><button type="button" className="btn plain" onClick={onClose}>Cancel</button></>}>
    {found ? <div className="stack">
      <p ref={review} tabIndex={-1} className="strong">{plural(found.sections.length, 'section')} found. Is this right?</p>
      <ul className="list">{found.sections.map((s) => <li key={s.id} className="item"><span className="grow stack tight" style={{ gap: 0 }}>
        <span><span className="code">{s.course}</span> {courseOf(uni, s.course)?.title}</span><span className="small soft">{s.code}, {when(s)}</span></span></li>)}</ul>
      {found.unread.length > 0 && <Note tone="warn"><p>Not everything could be used.</p><ul>{found.unread.map((u) => <li key={u}>{u}</li>)}</ul></Note>}
      <p className="small soft">If a course has several sections of one kind, all of them are added and you choose between them on the timetable.</p>
    </div> : <form id="timetable-import" className="stack" onSubmit={(e) => { e.preventDefault(); read(text) }}>
      <p className="soft">In {uni.registrar.name}, open your schedule or shopping cart, select the text and copy it here. Sections you are only considering work too.</p>
      <label className="field"><span>Your classes</span>
        <textarea className="textarea" rows={8} value={text} spellCheck={false} aria-describedby="timetable-import-note" aria-invalid={!!problem || undefined}
          placeholder={'ECON-UA 1\n001 Lecture MoWe 9:30AM - 10:45AM\n002 Recitation Fr 11:00AM - 12:15PM'} onChange={(e) => setText(e.target.value)} /></label>
      {problem && <p className="error" role="alert">{problem}</p>}
      <label className="field"><span>Or a calendar file (.ics)</span>
        <input className="input" type="file" accept=".ics,.txt,text/calendar,text/plain" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = '' }} /></label>
      <p id="timetable-import-note" className="small soft">It is read on this device and only the class times are kept. Leave out your name and ID. Pathway never needs your {uni.short} password.</p>
    </form>}
  </Modal>
}
