'use client'
import { GitCompareArrows } from 'lucide-react'
import { useState } from 'react'
import { facts, suggest } from '../domain/discover'
import { Empty, Icon } from './kit'
import { CourseTile } from './CourseTile'
import { useKeepFocus } from './Overview'
import { courseOf, plural, useUni } from './store'
import './Saved.css'

const MOST = 4

export function Saved() {
  const { uni, profile, term, ctx, go, open } = useUni()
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
      <ul className="tiles">{list.map((c) => <CourseTile key={c.code} found={facts(ctx, c)} className={chosen.includes(c.code) ? 'saved-on' : ''}
        actions={list.length > 1 && <label className="check saved-pick"><input type="checkbox" aria-label={`Select ${c.code} to compare`} checked={chosen.includes(c.code)} disabled={chosen.length >= MOST && !chosen.includes(c.code)} onChange={() => flip(c.code)} />Compare</label>} />)}</ul>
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
    <h2 id="saved-ideas">Worth a look for {term.name}</h2><ul className="tiles">{ideas.map((x) => <CourseTile key={x.course.code} found={x} />)}</ul>
  </section>
}
