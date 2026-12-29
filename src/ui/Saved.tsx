'use client'
import { GitCompareArrows } from 'lucide-react'
import { useState } from 'react'
import { hasReviews } from '../domain/reviews'
import { facts, suggest } from '../domain/discover'
import type { Course } from '../domain/types'
import { Demo, Empty, FitTag, Icon, Score, Tag, type Tone } from './kit'
import { Suggestion, useKeepFocus } from './Overview'
import { AddCourse, Code, SaveCourse } from './parts'
import { courseOf, credits, plural, useUni } from './store'
import './Saved.css'

const MOST = 4
const TIMES: Record<ReturnType<typeof facts>['fitTimes']['state'], [Tone, string]> = {
  fits: ['good', 'Times fit'], unknown: ['warn', 'Time not set'], clash: ['bad', 'Conflict'], none: ['none', 'Not running'],
}

export function Saved() {
  const { uni, profile, term, go, open } = useUni()
  const [picked, setPicked] = useState<string[]>([])
  const heading = useKeepFocus(profile.saved.length)
  const chosen = picked.filter((c) => profile.saved.includes(c))
  const flip = (code: string) => setPicked(chosen.includes(code) ? chosen.filter((c) => c !== code) : [...chosen, code])
  const list = profile.saved.map((c) => courseOf(uni, c)!)
  return <div className="page">
    <header className="page-head">
      <div><h1 ref={heading} tabIndex={-1} className="saved-title">Saved courses</h1>
        <p>{list.length ? `Checked against your ${term.name} timetable and degree. Saving alone does not plan a course.` : 'Keep courses here while you decide.'}</p></div>
      {!!list.length && <button type="button" className="btn" onClick={() => open('explore')}>Find more courses</button>}
    </header>
    {list.length ? <section aria-label="Shortlist">
      {list.length > 1 && <div className="saved-bar">
        <span className="soft" role="status">{chosen.length === MOST ? `${MOST} selected, the most you can compare` : chosen.length ? `${plural(chosen.length, 'course')} selected${chosen.length < 2 ? '. Pick one more to compare' : ''}` : `Select 2${list.length > 2 ? ` to ${Math.min(MOST, list.length)}` : ''} courses to compare them`}</span>
        <div className="row">
          {!!chosen.length && <button type="button" className="btn plain" onClick={() => setPicked([])}>Clear</button>}
          <button type="button" className="btn primary" disabled={chosen.length < 2} onClick={() => go({ compare: `courses:${chosen}` })}><Icon as={GitCompareArrows} />Compare{chosen.length > 1 ? ` ${chosen.length} courses` : ''}</button>
        </div>
      </div>}
      <ul className="list">{list.map((c) => <Row key={c.code} course={c} on={chosen.includes(c.code)} full={chosen.length >= MOST} flip={list.length > 1 ? () => flip(c.code) : undefined} />)}</ul>
    </section> : <>
      <Empty title="No saved courses yet"><p>Use the bookmark on any course to keep it here. You can then compare up to {MOST} side by side and add the one you want.</p>
        <button type="button" className="btn primary" onClick={() => open('explore')}>Explore courses</button></Empty>
      <Ideas />
    </>}
  </div>
}

function Ideas() {
  const { term, ctx } = useUni()
  const ideas = suggest(ctx, 3)
  return !!ideas.length && <section className="section saved-ideas" aria-labelledby="saved-ideas">
    <h2 id="saved-ideas">Worth a look for {term.name}</h2><ul className="list">{ideas.map((x) => <Suggestion key={x.course.code} course={x.course} />)}</ul>
  </section>
}

function Row({ course, on, full, flip }: { course: Course; on: boolean; full: boolean; flip?: () => void }) {
  const { uni, profile, audit, ctx, go } = useUni()
  const { fit, helping, fitTimes, rating, planned } = facts(ctx, course)
  const had = profile.attempts.some((a) => a.code === course.code)
  const counted = audit?.lines.filter((l) => l.items.some((i) => i.course.code === course.code)).map((l) => l.req.label) ?? []
  const [tone, word] = TIMES[fitTimes.state]
  const hours = course.syllabus?.hours
  return <li className={`saved-row${on ? ' on' : ''}`}>
    {flip && <label className="saved-pick"><input type="checkbox" checked={on} disabled={full && !on} onChange={flip} /><span className="sr">Select {course.code} to compare</span></label>}
    <div className="saved-course">
      <button type="button" className="overview-name" onClick={() => go({ course: course.code, prof: undefined })}><Code code={course.code} /><span className="strong">{course.title}</span></button>
      <p className="soft small">{credits(uni, course.credits)}, {course.dept}</p>
      <p className="saved-about">{course.about}</p>
    </div>
    <dl className="saved-facts">
      <div><dt>Counts toward</dt><dd>{!audit ? <span className="soft">Add your degree to see</span> : helping.length ? helping.map((l) => <span key={l.key}>{l.req.label}</span>)
        : counted.length ? [...new Set(counted)].slice(0, 2).map((l) => <span key={l}>{l}</span>) : <span className="soft">Total credits only</span>}</dd></div>
      <div><dt>Fit</dt><dd><FitTag fit={fit} />{!had && !planned && <><Tag tone={tone}>{word}</Tag>{fitTimes.state !== 'fits' && fitTimes.state !== 'unknown' && <span className="soft small">{fitTimes.text}</span>}</>}</dd></div>
      <div><dt>{hasReviews(uni) ? 'Reviews and workload' : 'Workload'}</dt><dd>{hasReviews(uni) && <span className="row"><Score of={rating} />{rating && <Demo />}</span>}<span className="soft small">{hours ? `${hours[0] === hours[1] ? hours[0] : `${hours[0]} to ${hours[1]}`} hours a week in a past syllabus` : 'Workload unknown'}</span></dd></div>
    </dl>
    <div className="row saved-do"><SaveCourse code={course.code} /><AddCourse course={course} /></div>
  </li>
}
