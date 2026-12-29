'use client'
import { Check, Clock, MapPin } from 'lucide-react'
import { facts } from '../domain/discover'
import { check, clashes, explain, when } from '../domain/timetable'
import type { Section } from '../domain/types'
import { FitTag, Icon, Tag } from './kit'
import { AddCourse, Code } from './parts'
import { teaches } from './ProfessorsFind'
import { choose } from '../domain/edit'
import { courseOf, useUni } from './store'
import './Professors.css'

/** One section with this person: when it meets, whether it fits, and a button that puts it in the timetable. */
export function SectionChoice({ section: s }: { section: Section }) {
  const { uni, profile, change, ctx } = useUni()
  const on = profile.plan.some((p) => p.sections.includes(s.id))
  const taken = facts(ctx, courseOf(uni, s.course)!).fit.status === 'taken'
  const fit = check(ctx, s)
  const where = uni.places.find((p) => p.id === s.place)
  const pick = () => { if (on) return; const { edit, say } = choose(ctx, s); change(edit, say) }
  return <div className={`option prof-choice${on ? ' on' : ''}`}>
    <div className="stack tight grow">
      <span className="row wrap"><span className="strong">{s.code}</span>
        {clashes(fit) ? <Tag tone="bad">Conflict</Tag> : fit.unknown ? <Tag tone="warn">Time not set</Tag> : fit.tight.length ? <Tag tone="warn">Rushed walk</Tag> : <Tag tone="good">Fits</Tag>}
        {s.status === 'full' && <Tag tone="warn">Full</Tag>}</span>
      <span className="meta"><Icon as={Clock} size={13} />{when(s)}</span>
      {where && <span className="meta"><Icon as={MapPin} size={13} />{where.name}</span>}
      {(clashes(fit) || !!fit.tight.length) && <span className="small">{explain(uni, fit)}</span>}
    </div>
    {(on || !taken) && <button type="button" className="btn" aria-pressed={on} onClick={pick}>{on && <Icon as={Check} />}{on ? 'Chosen' : 'Choose'}<span className="sr"> {s.course} {s.code}</span></button>}
  </div>
}

/** What someone teaches in the term being planned, course by course. */
export function TeachingNow({ id }: { id: string }) {
  const { uni, profile, term, ctx, go } = useUni()
  const list = teaches(uni, id, term.id)
  if (!list.length) return <p className="soft">Not teaching any section in {term.name}.</p>
  return <div className="stack loose">{[...Map.groupBy(list, (s) => s.course)].map(([code, sections]) => {
    const course = courseOf(uni, code)!
    return <div key={code} className="stack">
      <div className="between prof-course">
        <div>
          <button type="button" className="link prof-link" onClick={() => go({ course: code, prof: undefined })}><Code code={code} /></button>
          <p>{course.title}</p>
          <FitTag fit={facts(ctx, course).fit} />
        </div>
        {profile.plan.some((p) => p.code === code) && <AddCourse course={course} />}
      </div>
      {sections.map((s) => <SectionChoice key={s.id} section={s} />)}
    </div>
  })}</div>
}
