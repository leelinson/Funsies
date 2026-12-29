'use client'
import { ArrowLeft, CalendarHeart, ExternalLink, GitCompareArrows, PencilLine } from 'lucide-react'
import { useState } from 'react'
import { digest, externalSources, hasReviews, reviewsFor, summarise } from '../domain/reviews'
import { Demo, Empty, Icon, IconButton, Note, Panel, Scale, Tip } from './kit'
import { ProfScore } from './parts'
import { difficultyWord, teaches } from './ProfessorsFind'
import { ReviewItem, Spread, TeachingNow, hoursText, outOf5 } from './ProfessorsParts'
import { plural, profOf, useUni } from './store'

const FIRST = 4

export function ProfPanel({ id }: { id: string }) {
  const { uni, profile, term, ctx, route, go, change } = useUni()
  const [course, setCourse] = useState('')
  const [when, setWhen] = useState('')
  const [all, setAll] = useState(false)
  const who = profOf(uni, id)
  const close = () => go({ prof: undefined }, true)
  if (!who) return <Panel title="Professor" label="Professor" onClose={close}><Empty title="We can't find this professor"><p>The link may be old, or from the other university.</p><button type="button" className="btn" onClick={() => go({ prof: undefined, view: 'professors' })}>See all professors</button></Empty></Panel>

  const every = reviewsFor(ctx, { instructor: id })
  const shown = every.filter((r) => (!course || r.course === course) && (!when || r.term === when))
  const s = summarise(shown)
  const themes = s ? digest(s) : []
  const courses = [...new Set(every.map((r) => r.course))].sort()
  const terms = [...new Set(every.map((r) => r.term))]
  // The student's own review first, then ones that say something.
  const reviews = [...shown].sort((a, b) => Number(b.source === 'mine') - Number(a.source === 'mine') || Number(!!b.text) - Number(!!a.text))
  const liked = profile.prefs.instructors.includes(id)
  const history = [
    ...uni.terms.filter((t) => t.published).map((t) => ({ term: t.name, codes: [...new Set(teaches(uni, id, t.id).map((x) => x.course))], next: true })).filter((t) => t.codes.length).reverse(),
    ...[...new Set(Object.values(who.taught).flat())].sort((a, b) => order(b) - order(a)).map((t) => ({ term: t, codes: Object.keys(who.taught).filter((c) => who.taught[c].includes(t)), next: false })),
  ]
  // Others teaching the same courses this term are who a student would weigh up.
  const mine = new Set(teaches(uni, id, term.id).map((x) => x.course))
  const rivals = [...new Set(uni.sections.filter((x) => x.term === term.id && x.status !== 'cancelled' && mine.has(x.course) && x.instructor && x.instructor !== id).map((x) => x.instructor!))]
  const past = Object.keys(who.taught).length > 0

  return <Panel title={who.name} label={who.name} onClose={close}
    back={route.course && <IconButton icon={ArrowLeft} label={`Back to ${route.course}`} onClick={close} />}
    footer={<>
      <button type="button" className="btn primary" onClick={() => go({ compare: `profs:${[id, ...rivals].slice(0, 3)}` })}><Icon as={GitCompareArrows} />Compare</button>
      {past && <button type="button" className="btn" onClick={() => go({ review: id })}><Icon as={PencilLine} />Write a review</button>}
      <Tip text="Generated timetables try to use sections with professors you prefer."><button type="button" className="btn" aria-pressed={liked}
        onClick={() => change((p) => ({ ...p, prefs: { ...p.prefs, instructors: liked ? p.prefs.instructors.filter((x) => x !== id) : [...p.prefs.instructors, id] } }), liked ? `${who.name} is no longer preferred` : `Timetables will prefer ${who.name}`)}><Icon as={CalendarHeart} />{liked ? 'Preferred' : 'Prefer'}</button></Tip>
    </>}>
    <div className="stack tight">
      <p className="soft">{[who.title, who.dept].filter(Boolean).join(', ')}</p>
      <div className="row wrap"><ProfScore id={id} />{every.some((r) => r.source === 'demo') && <Demo>Demo reviews, invented</Demo>}</div>
    </div>

    <section className="section"><h2>In {term.name}</h2><TeachingNow id={id} /></section>

    <section className="section prof-ratings">
      <header><h2>What students say</h2></header>
      {!every.length ? <p className="soft">{hasReviews(uni) ? `No reviews yet, so there is nothing to average. That says nothing about how ${who.name} teaches.` : `Pathway has no ratings of its own yet. Read what students say about ${who.name} on Rate My Professors.`}</p> : <>
        <div className="row prof-from">
          <select className="select" aria-label="Course reviewed" value={course} onChange={(e) => { setCourse(e.target.value); setAll(false) }}><option value="">All courses ({every.length})</option>{courses.map((c) => <option key={c} value={c}>{c} ({every.filter((r) => r.course === c).length})</option>)}</select>
          <select className="select" aria-label="Term reviewed" value={when} onChange={(e) => { setWhen(e.target.value); setAll(false) }}><option value="">Any term</option>{terms.map((t) => <option key={t}>{t}</option>)}</select>
        </div>
        {!shown.length && <p className="soft">No reviews of {course} from {when}. <button type="button" className="link" onClick={() => { setCourse(''); setWhen('') }}>Show all reviews</button></p>}
        {s && <>
          {s.few && <Note tone="warn">Only {plural(s.count, 'demo review')} here. Treat these numbers as a hint, not a pattern.</Note>}
          <div className="prof-teaching"><Spread of={s} /><Scale rows={[['Teaching', s.overall], ['Clarity', s.clarity], ['Organization', s.organization], ['Fair grading', s.fairness]]} /></div>
          <div className="prof-expect"><h3>What to expect</h3>
            <p>{difficultyWord(s.difficulty)}: difficulty {outOf5(s.difficulty)}. {hoursText(s.hours)} outside class. {Math.round(s.again * s.count)} of {s.count} would take a course with them again.</p>
            <p className="small soft">Difficulty is about the course, not the quality of teaching.</p></div>
          {!!themes.length && <div className="stack tight"><h3>Themes</h3><ul className="prof-themes">{themes.map((t) => <li key={t}>{t}</li>)}</ul></div>}
          <p className="small soft">From {plural(s.count, 'demo review')}, {s.range}.{s.own ? ` Your own ${s.own === 1 ? 'review is' : 'reviews are'} not counted.` : ''}</p>
        </>}
        <div>{(all ? reviews : reviews.slice(0, FIRST)).map((r) => <ReviewItem key={r.id} review={r} />)}</div>
        {!all && reviews.length > FIRST && <button type="button" className="btn" onClick={() => setAll(true)}>Show all {reviews.length} reviews</button>}
      </>}
    </section>

    <section className="section"><h2>Courses taught</h2>
      {history.length ? <dl className="prof-history">{history.map((h) => <div key={h.term}><dt>{h.term}{h.next && <span className="soft"> (scheduled)</span>}</dt><dd>{h.codes.map((c) => <button key={c} type="button" className="prof-code" onClick={() => go({ course: c, prof: undefined })}>{c}</button>)}</dd></div>)}</dl> : <p className="soft">No teaching on record yet.</p>}
    </section>

    <section className="section"><h2>Reviews elsewhere</h2>
      {externalSources(uni, who.name).map((x) => <div key={x.id} className="stack tight"><a className="link prof-out" href={x.url} target="_blank" rel="noreferrer">{x.name}<Icon as={ExternalLink} size={13} /><span className="sr"> (opens in a new tab)</span></a><p className="small soft">{x.note}</p></div>)}
    </section>
  </Panel>
}

const SEASONS = ['January', 'Winter', 'Spring', 'Summer', 'Fall']
const order = (term: string) => { const [season, year] = term.split(' '); return Number(year) * 10 + SEASONS.indexOf(season) }
