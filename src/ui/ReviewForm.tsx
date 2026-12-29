'use client'
import { Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { TAGS, type Review } from '../domain/types'
import { hasReviews } from '../domain/reviews'
import { Fold, Icon, Modal, Note } from './kit'
import { deleteReview, saveReview } from '../domain/edit'
import { ReviewItem } from './ProfessorsParts'
import { courseOf, profOf, useUni } from './store'

type Draft = Partial<Omit<Review, 'hours'>> & { hours?: string }
const LONGEST = 1000
/** Closing by accident must not lose what was written. Lasts until the page is reloaded. */
const drafts = new Map<string, Draft>()
const SCORES = {
  overall: ['Poor', 'Weak', 'Okay', 'Good', 'Excellent'], difficulty: ['Very easy', 'Easy', 'Moderate', 'Hard', 'Very hard'],
  clarity: ['Very unclear', 'Unclear', 'Okay', 'Clear', 'Very clear'], organization: ['Chaotic', 'Loose', 'Okay', 'Organized', 'Very organized'], fairness: ['Unfair', 'Somewhat unfair', 'Okay', 'Fair', 'Very fair'],
} as const
type Key = keyof typeof SCORES

/** `id` is an instructor id, or 'instructor.review' to edit one of the student's own reviews. */
export function ReviewForm({ id }: { id: string }) {
  const { uni, profile, change, go } = useUni()
  const [person, reviewId] = id.split('.')
  const who = profOf(uni, person)
  const key = `${uni.id} ${id}`
  const taught = Object.entries(who?.taught ?? {}).flatMap(([course, terms]) => terms.map((term) => ({ course, term })))
  const [d, setD] = useState<Draft>(() => {
    const old = profile.reviews.find((r) => r.id === reviewId)
    if (drafts.has(key)) return drafts.get(key)!
    if (old) return { ...old, hours: old.hours?.toString() }
    // Start from the class the student says they took with this person.
    const took = taught.find((t) => profile.attempts.some((a) => a.code === t.course && a.term === t.term)) ?? taught.find((t) => profile.attempts.some((a) => a.code === t.course))
    return { course: took?.course ?? (new Set(taught.map((t) => t.course)).size === 1 ? taught[0].course : undefined), term: took?.term, tags: [] }
  })
  const [step, setStep] = useState<'write' | 'preview'>('write')
  const [tried, setTried] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const saved = useRef(false)
  const latest = useRef(d)
  latest.current = d
  const touched = useRef(false)
  useEffect(() => () => { if (saved.current) drafts.delete(key); else if (touched.current) drafts.set(key, latest.current) }, [key])
  // Missing answers are named beside each question, and focus goes to the first.
  useEffect(() => { if (tried) form.current?.querySelector<HTMLElement>('[data-missing] select, [data-missing] input')?.focus() }, [tried])

  const close = () => go({ review: undefined }, true)
  if (!who || !taught.length) return <Modal title="Write a review" label="Write a review" onClose={close}><p>{who ? `${who.name} has no past courses on record, so there is no class to review yet.` : "We can't find this professor."}</p></Modal>

  const put = (more: Draft) => { touched.current = true; setTried(false); setD((x) => ({ ...x, ...more })) }
  const hours = d.hours?.trim() ? Number(d.hours) : undefined
  const badHours = hours !== undefined && !(hours >= 0 && hours <= 60)
  const missing = { course: !d.course, term: !d.term, overall: !d.overall, difficulty: !d.difficulty, again: d.again === undefined, hours: badHours }
  const same = profile.reviews.find((r) => r.id !== reviewId && r.instructor === person && r.course === d.course && r.term === d.term)
  const now = new Date()
  const review = {
    ...d, id: reviewId && profile.reviews.some((r) => r.id === reviewId) ? reviewId : same?.id ?? `mine-${now.getTime().toString(36)}`, instructor: person, hours, tags: d.tags ?? [], text: d.text?.trim() || undefined, source: 'mine',
    date: [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-'),
  } as Review
  const next = () => { if (Object.values(missing).some(Boolean)) { setTried(false); requestAnimationFrame(() => setTried(true)) } else setStep('preview') }
  const save = () => {
    saved.current = true
    change(saveReview(review), reviewId ? 'Your review was updated' : 'Review saved in this browser')
    close()
  }
  const need = (k: keyof typeof missing) => (tried && missing[k] ? { 'data-missing': true } : {})
  const oops = (k: keyof typeof missing, say: string) => tried && missing[k] && <span className="error" role="alert">{say}</span>
  const rate = (k: Key, label: string, ask?: string) => <fieldset className="field prof-rate" {...(ask ? need(k as 'overall') : {})}>
    <legend>{label}</legend>
    <div className="prof-rate-row">{SCORES[k].map((word, i) => <label key={word} className={d[k] === i + 1 ? 'on' : ''}><input type="radio" className="sr" name={k} checked={d[k] === i + 1} onChange={() => put({ [k]: i + 1 })} /><b>{i + 1}</b><span>{word}</span></label>)}</div>
    {ask && oops(k as 'overall', ask)}
  </fieldset>

  return <Modal width={600} title={step === 'preview' ? 'Check your review' : reviewId ? `Edit your review of ${who.name}` : `Review ${who.name}`} label={reviewId ? 'Edit your review' : 'Write a review'} onClose={close} footer={step === 'preview'
    ? <><button type="button" className="btn primary" onClick={save}>{reviewId || same ? 'Save changes' : 'Save review'}</button><button type="button" className="btn" onClick={() => setStep('write')}>Keep editing</button></>
    : <><button type="button" className="btn primary" onClick={next}>Preview</button>
      {reviewId && <button type="button" className="btn danger" onClick={() => { saved.current = true; change(deleteReview(reviewId), 'Your review was deleted'); close() }}><Icon as={Trash2} />Delete review</button>}
      <span className="small soft">Nothing is saved until you check it.</span></>}>
    {step === 'preview' ? <>
      <ReviewItem review={review} preview />
      <Note tone="info">Saved in this browser only. Nobody else can see it{hasReviews(uni) && ', and it never changes the demo averages'}.</Note>
      {same && <Note tone="warn">You already reviewed {d.course} from {d.term}. Saving replaces that review.</Note>}
    </> : <form ref={form} className="stack loose prof-form" onSubmit={(e) => { e.preventDefault(); next() }}>
      <div className="prof-from prof-took">
        <label className="field grow" {...need('course')}><span>Course</span><select className="select" value={d.course ?? ''} onChange={(e) => put({ course: e.target.value, term: who.taught[e.target.value].length === 1 ? who.taught[e.target.value][0] : undefined })}>
          <option value="" disabled>Choose a course</option>{Object.keys(who.taught).map((c) => <option key={c} value={c}>{c} {courseOf(uni, c)?.title}</option>)}</select>{oops('course', 'Choose the course you took')}</label>
        <label className="field grow" {...need('term')}><span>Term</span><select className="select" value={d.term ?? ''} disabled={!d.course} onChange={(e) => put({ term: e.target.value })}>
          <option value="" disabled>Choose a term</option>{(who.taught[d.course ?? ''] ?? []).map((t) => <option key={t}>{t}</option>)}</select>{oops('term', 'Choose when you took it')}</label>
      </div>
      {rate('overall', 'How good was the teaching?', 'Rate the teaching')}
      {rate('difficulty', 'How difficult was the course?', 'Rate the difficulty')}
      <fieldset className="field" {...need('again')}><legend>Would you take a course with them again?</legend>
        <div className="row">{([[true, 'Yes'], [false, 'No']] as const).map(([v, word]) => <label key={word} className="check prof-yes"><input type="radio" name="again" checked={d.again === v} onChange={() => put({ again: v })} />{word}</label>)}</div>{oops('again', 'Choose yes or no')}</fieldset>
      <label className="field"><span>What should the next student know? <span className="soft">Optional</span></span>
        <textarea className="textarea" rows={4} maxLength={LONGEST} value={d.text ?? ''} onChange={(e) => put({ text: e.target.value })} aria-describedby="prof-text-help" />
        <span className="small soft" id="prof-text-help">Describe the teaching and the work. Leave out names of students and anything private.{(d.text?.length ?? 0) > LONGEST - 200 && ` ${LONGEST - d.text!.length} characters left.`}</span></label>
      <Fold summary="Add more detail" open={!!(d.clarity || d.organization || d.fairness || d.hours || d.tags?.length) || (tried && badHours)}>
        <div className="stack loose prof-more">
          {rate('clarity', 'Clarity')}{rate('organization', 'Organization')}{rate('fairness', 'Grading fairness')}
          <label className="field" {...need('hours')}><span>Hours a week outside class</span><input className="input prof-hours" type="number" inputMode="numeric" min={0} max={60} value={d.hours ?? ''} aria-invalid={badHours} onChange={(e) => put({ hours: e.target.value })} />{oops('hours', 'Enter a number from 0 to 60')}</label>
          <fieldset className="field"><legend>What stood out?</legend><div className="pills">{TAGS.map((t) => { const on = d.tags?.includes(t) ?? false; return <button key={t} type="button" className="pill" aria-pressed={on} onClick={() => put({ tags: on ? d.tags!.filter((x) => x !== t) : [...(d.tags ?? []), t] })}>{t}</button> })}</div></fieldset>
        </div>
      </Fold>
    </form>}
  </Modal>
}
