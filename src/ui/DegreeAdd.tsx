'use client'
import { Check, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Context } from '../domain/context'
import { NO_FILTERS, discover, facts, suggest } from '../domain/discover'
import { dropCourse, moveCourse, planCourse } from '../domain/edit'
import { offering } from '../domain/roadmap'
import type { Term } from '../domain/types'
import { inTerm } from './DegreeFacts'
import { FitTag, Icon, Modal } from './kit'
import { courseOf, credits, useUni } from './store'

/** Fills one term. Everything is judged as of that term: what will be finished, what runs, and which times fit. */
export function AddToTerm({ term, onClose }: { term: Term; onClose: () => void }) {
  const { uni, profile, ctx, change } = useUni()
  const here = useMemo<Context>(() => ({ ...ctx, term }), [ctx, term])
  const [q, setQ] = useState('')
  // The list holds still while courses are added, so a row never jumps away from under the pointer.
  const [first] = useState(() => suggest(here, 6).map((x) => x.course.code))
  const codes = q.trim() ? discover(here, { ...NO_FILTERS, text: q }).results.filter((x) => x.fit.status !== 'taken').slice(0, 12).map((x) => x.course.code) : first
  const load = inTerm(uni, profile.plan, term.id).credits
  const max = term.season === 'summer' ? uni.load.summerMax : uni.load.max
  const title = `Add to ${term.name}`
  return <Modal title={title} label={title} width={640} onClose={onClose} footer={<>
    <span className="grow soft nums">{credits(uni, load)} planned{term.season === 'january' ? '' : `, ${load > max ? 'over the' : 'of at most'} ${credits(uni, max)}${load > max ? ' allowed without permission' : ''}`}</span>
    <button type="button" className="btn primary" onClick={onClose}>Done</button></>}>
    <label className="degree-search"><Icon as={Search} /><span className="sr">Search courses for {term.name}</span>
      <input className="input" type="search" placeholder="Search by code, title or topic" value={q} onChange={(e) => setQ(e.target.value)} /></label>
    <section className="stack tight" aria-live="polite">
      <h3>{q.trim() ? (codes.length ? 'Matching courses' : 'No course matches that') : codes.length ? 'Good fits for this term' : 'No suggestions for this term'}</h3>
      {!codes.length && <p className="soft">{q.trim() ? 'Try a subject such as history, or part of a course code.' : `Nothing you can take yet usually runs in ${term.name}. Search to see every course.`}</p>}
      <ul className="list">{codes.map((code) => {
        const x = facts(here, courseOf(uni, code)!)
        const { course, planned } = x
        const runs = offering(uni, course, term)
        const on = planned?.term === term.id
        const add = () => change(on ? dropCourse(code) : planned ? moveCourse(code, term.id) : planCourse(code, term.id, x.fitTimes.sets?.map((s) => s.id)),
          `${code} ${on ? 'removed from' : planned ? 'moved to' : 'added to'} ${term.name}`)
        return <li key={code} className="degree-pick">
          <div className="stack tight">
            <p><span className="code">{code}</span> {course.title} <span className="soft small nums">{credits(uni, course.credits)}</span></p>
            <p className="row wrap degree-facts"><FitTag fit={x.fit} /><span className="soft small">{[
              runs === 'confirmed' ? 'Sections published' : runs === 'usual' ? `Usually runs in ${term.season}` : `Not usually offered in ${term.season}`,
              ...(planned && !on ? [`Planned for ${uni.terms.find((t) => t.id === planned.term)!.name}`] : []), ...x.reasons.filter((r) => /^(Counts|Unlocks)/.test(r)),
            ].join('. ')}</span></p>
          </div>
          <button type="button" className="btn" aria-pressed={on} onClick={add}><Icon as={on ? Check : Plus} />{on ? 'Added' : planned ? 'Move here' : 'Add'}<span className="sr"> {code}</span></button>
        </li>
      })}</ul>
    </section>
  </Modal>
}
