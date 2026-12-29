'use client'
import { Check, Clock, MapPin, Pencil, Trash2 } from 'lucide-react'
import { facts } from '../domain/discover'
import type { Summary } from '../domain/reviews'
import { check, clashes, explain, when } from '../domain/timetable'
import type { Review, Section } from '../domain/types'
import { Demo, FitTag, Icon, Tag } from './kit'
import { AddCourse, Code } from './parts'
import { difficultyWord, teaches } from './ProfessorsFind'
import { choose, deleteReview } from '../domain/edit'
import { courseOf, plural, useUni } from './store'
import './Professors.css'

export const outOf5 = (n: number) => `${n.toFixed(1)} of 5`
export const hoursText = (n: number | null) => (n === null ? 'Hours not reported' : `About ${Math.round(n)} hours a week`)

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

/** How many gave each score, so an average can't hide a disagreement. */
export const Spread = ({ of }: { of: Summary }) => (
  <dl className="prof-spread">{[5, 4, 3, 2, 1].map((n) => {
    const count = of.spread[n - 1]
    return <div key={n}><dt>{n}<span className="sr"> out of 5</span></dt><dd className="prof-track" aria-hidden="true"><i style={{ width: `${(count / of.count) * 100}%` }} /></dd><dd className="nums">{count}<span className="sr"> {count === 1 ? 'review' : 'reviews'}</span></dd></div>
  })}</dl>
)

/** One review in full. `preview` leaves out what can't be done before it is saved. */
export function ReviewItem({ review: r, preview }: { review: Review; preview?: boolean }) {
  const { change, go } = useUni()
  const mine = r.source === 'mine'
  const facts = [
    r.clarity && `Clarity ${r.clarity}`, r.organization && `Organization ${r.organization}`, r.fairness && `Grading fairness ${r.fairness}`,
    typeof r.hours === 'number' && `${plural(r.hours, 'hour')} a week`,
  ].filter(Boolean)
  return <article className={`prof-review${mine ? ' mine' : ''}`} aria-label={`${mine ? 'Your' : 'Demo'} review of ${r.course}, ${r.term}`}>
    <header className="between">
      <p><span className="code">{r.course}</span> <span className="soft">{r.term}</span></p>
      {mine ? <span className="small strong">Your review</span> : <Demo />}
    </header>
    <p className="row wrap small"><span className="strong">Teaching {r.overall} of 5</span><span className="soft">{difficultyWord(r.difficulty)}, difficulty {r.difficulty} of 5</span><span className="soft">{r.again ? 'Would take again' : 'Would not take again'}</span></p>
    {r.text && <p className="prof-words">{r.text}</p>}
    {!!facts.length && <p className="small soft">{facts.join(', ')}</p>}
    {!!r.tags.length && <p className="small soft">Mentions {r.tags.map((t) => t.toLowerCase()).join(', ')}</p>}
    {mine && !preview && <footer className="row wrap">
      <button type="button" className="btn" onClick={() => go({ review: `${r.instructor}.${r.id}` })}><Icon as={Pencil} />Edit<span className="sr"> your review of {r.course}</span></button>
      <button type="button" className="btn plain" onClick={() => change(deleteReview(r.id), 'Your review was deleted')}><Icon as={Trash2} />Delete<span className="sr"> your review of {r.course}</span></button>
      <span className="small soft">Kept in this browser. Only you can see it.</span>
    </footer>}
  </article>
}
