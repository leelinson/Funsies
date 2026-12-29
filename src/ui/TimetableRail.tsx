'use client'
import { Lock, LockOpen, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { NO_FILTERS, encode, facts, suggest } from '../domain/discover'
import { toggleLock } from '../domain/edit'
import { check, clashes, when } from '../domain/timetable'
import type { Section } from '../domain/types'
import { Icon, IconButton, Tag } from './kit'
import { AddCourse, COMPONENTS } from './parts'
import { courseOf, hue, profOf, sectionsOf, useUni } from './store'
import { both, continuing, missingParts, yearBlocks } from './TimetableFacts'
import type { Picked } from './TimetableInspector'
import { Commitments, NEW_BLOCK, wishes, type Draft } from './TimetablePrefs'

/** Beside the week: the term's courses, what could join them, and the time that is taken. */
export function TimetableRail({ shown, onPick, onEdit, preview }: { shown: Section[]; onPick: (p: Picked) => void; onEdit: (d: Draft) => void; preview: (s: Section[]) => void }) {
  const { uni, profile, term, change, go, open, ctx } = useUni()
  const mine = profile.plan.filter((p) => p.term === term.id)
  const carried = [...new Set(shown.filter((s) => s.term !== term.id).map((s) => s.course))]
  const ideas = useMemo(() => {
    const saved = profile.saved.flatMap((code) => courseOf(uni, code) ?? []).map((c) => facts(ctx, c)).filter((x) => !x.planned && x.fit.status !== 'taken' && x.fitTimes.state !== 'none')
    const more = suggest(ctx, 4).filter((x) => !saved.some((s) => s.course === x.course))
    return [...saved, ...more].slice(0, 4)
  }, [ctx, uni, profile.saved])
  const asked = wishes(profile.prefs, (id) => profOf(uni, id)?.name)
  const running = continuing(ctx)

  return <div className="timetable-rail">
    <section className="section" aria-labelledby="timetable-courses">
      <header><h2 id="timetable-courses">Courses</h2><IconButton icon={Plus} label="Find a course that fits" onClick={() => open('explore', { f: encode({ ...NO_FILTERS, fits: true, eligible: true }) })} /></header>
      {mine.length + carried.length > 0 ? <ul className="list">
        {mine.map((p) => {
          const own = sectionsOf(uni, p.sections)
          const missing = missingParts(uni, p)
          const bad = own.some((s) => clashes(check(ctx, s, shown.filter((x) => x.course !== p.code))))
          return <li key={p.code} className="item timetable-row hoverable">
            <button type="button" className="grow timetable-open" onClick={() => onPick({ code: p.code, comp: own.length ? missing[0] : undefined })}>
              <i className={`dot ${hue(profile, p.code)}`} aria-hidden="true" />
              <span className="grow stack tight" style={{ gap: 0 }}><span className="code">{p.code}</span><span className="small soft clip">{courseOf(uni, p.code)?.title}</span>
                {bad ? <Tag tone="bad">Conflict</Tag> : own.some((s) => s.status === 'cancelled') ? <Tag tone="bad">Section cancelled</Tag>
                  : !own.length ? <Tag tone="warn">{missing.length ? 'Choose times' : uni.noSections ? 'No class times' : 'No sections published'}</Tag>
                  : missing.length ? <Tag tone="warn">Needs a {missing.map((c) => (COMPONENTS[c] ?? c).toLowerCase()).join(' and ')}</Tag>
                  : <span className="small soft">{own.map((s) => s.code).join(', ')}</span>}</span>
            </button>
            {own.length > 0 && <IconButton icon={p.locked ? Lock : LockOpen} size={14} aria-pressed={!!p.locked} label={p.locked ? `Unlock ${p.code}` : `Keep these sections of ${p.code}`}
              onClick={() => change(toggleLock(p.code), p.locked ? `${p.code} unlocked` : `${p.code} locked. Generated timetables will keep these sections`)} />}
          </li>
        })}
        {carried.map((code) => <li key={code} className="item timetable-row hoverable"><button type="button" className="grow timetable-open" onClick={() => onPick({ code })}>
          <i className={`dot ${hue(profile, code)}`} aria-hidden="true" /><span className="grow stack tight" style={{ gap: 0 }}><span className="code">{code}</span><span className="small soft">Continues from an earlier term</span></span></button></li>)}
      </ul> : <p className="soft small">Add a course and its classes land on the week.</p>}
      {running.length > 0 && <div className="small stack tight"><Tag tone="warn">{both(running.map((a) => a.code))} {running.length > 1 ? 'run' : 'runs'} all year</Tag>
        <p className="soft">Say which section you are in, so nothing here overlaps it.</p>
        {running.map(({ code, parts }) => parts.length ? parts.map(([comp, list]) => (
          <label key={code + comp} className="field"><span>{code} {(COMPONENTS[comp] ?? comp).toLowerCase()}</span>
            <select className="select" value="" onChange={(e) => { const s = list.find((x) => x.id === e.target.value)!; change((p) => ({ ...p, blocks: [...p.blocks, ...yearBlocks(s)] }), `${code} ${s.code} added to your commitments`) }}>
              <option value="" disabled>Choose your section</option>{list.map((s) => <option key={s.id} value={s.id}>{s.code}, {when(s)}</option>)}</select></label>))
          : <p key={code}><button type="button" className="link" onClick={() => onEdit({ ...NEW_BLOCK, label: code, start: 600, end: 720 })}>Add {code}</button> <span className="soft">No published times</span></p>)}</div>}
    </section>

    {ideas.length > 0 && <section className="section" aria-labelledby="timetable-ideas">
      <header><h2 id="timetable-ideas">{mine.length ? 'Could join them' : 'Start with one of these'}</h2></header>
      <ul className="list">{ideas.map(({ course, fitTimes, reasons }) => (
        <li key={course.code} className="item timetable-row timetable-idea" onMouseEnter={() => preview(fitTimes.sets ?? [])} onMouseLeave={() => preview([])} onFocus={() => preview(fitTimes.sets ?? [])} onBlur={() => preview([])} onClick={() => preview([])}>
          <span className="grow stack tight" style={{ gap: 0 }}><button type="button" className="code timetable-name" onClick={() => go({ course: course.code, prof: undefined })}>{course.code}</button>
            <span className="small clip">{course.title}</span><span className="small soft">{fitTimes.state === 'fits' ? reasons[0] ?? fitTimes.text : fitTimes.text}</span></span>
          <AddCourse course={course} />
        </li>))}</ul>
    </section>}

    <Commitments onEdit={onEdit} />

    <section className="section" aria-labelledby="timetable-wishes">
      <header><h2 id="timetable-wishes">Preferences</h2><button type="button" className="link small" onClick={() => go({ tab: 'options' })}>Change<span className="sr"> preferences</span></button></header>
      <p className="small soft">{asked.length ? `${asked.join('. ')}.` : 'None set. Ask for days off, later starts or a professor you like.'}</p>
    </section>
  </div>
}
