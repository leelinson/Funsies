'use client'
import { Clock, Lock, LockOpen, MapPin, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { dropCourse, setSections, toggleLock } from '../domain/edit'
import { digest, hasReviews, reviewsFor, summarise } from '../domain/reviews'
import { around, check, clashes, components, explain, swaps, when } from '../domain/timetable'
import type { Section } from '../domain/types'
import { Demo, Icon, IconButton, Note, Panel, Scale, Segmented, Tag } from './kit'
import { COMPONENTS, ProfScore, SectionPicker } from './parts'
import { courseOf, plural, profOf, sectionsOf, useUni } from './store'
import { codes } from './TimetableFacts'

export type Picked = { code: string; comp?: string }

/** The class you clicked: who teaches it, whether it fits, and every other time it could be, without leaving the week. */
export function TimetableInspector({ picked, onPick, onClose, preview }: { picked: Picked; onPick: (p: Picked) => void; onClose: () => void; preview: (s: Section[]) => void }) {
  const { uni, profile, term, change, go, ctx } = useUni()
  const { code } = picked
  const course = courseOf(uni, code)
  const planned = profile.plan.find((p) => p.code === code)
  if (!course || !planned) return null
  const comps = components(uni, code, planned.term)
  const comp = picked.comp && comps.includes(picked.comp) ? picked.comp : comps[0]
  const mine = sectionsOf(uni, planned.sections)
  const s = mine.find((x) => x.comp === comp)
  const home = uni.terms.find((t) => t.id === planned.term)!
  const elsewhere = planned.term !== term.id
  const better = elsewhere ? [] : swaps(ctx, code)
  const close = () => { preview([]); onClose() }

  return <Panel key={code} title={code} label={`${code} in your timetable`} onClose={close}
    actions={planned.sections.length > 0 && <IconButton icon={planned.locked ? Lock : LockOpen} aria-pressed={!!planned.locked} label={planned.locked ? `Unlock ${code}` : `Lock ${code} so generated timetables keep it`}
      onClick={() => change(toggleLock(code), planned.locked ? `${code} unlocked` : `${code} locked. Generated timetables will keep these sections`)} />}
    footer={<><button type="button" className="btn" onClick={() => go({ course: code, prof: undefined })}>Full course details</button>
      <button type="button" className="btn plain danger" style={{ marginInlineStart: 'auto' }} onClick={() => { change(dropCourse(code), `${code} removed from ${home.name}`); close() }}><Icon as={Trash2} />Remove</button></>}>
    <div className="stack">
      <h1>{course.title}</h1>
      {comps.length > 1 && <div><Segmented label="Part of the course" value={comp} onChange={(c) => onPick({ code, comp: c })}
        options={comps.map((c) => ({ value: c, label: COMPONENTS[c] ?? c }))} /></div>}
      {s ? <Chosen s={s} /> : comps.length > 0 && <Tag tone="warn">No {(COMPONENTS[comp] ?? comp).toLowerCase()} chosen yet</Tag>}
    </div>

    {elsewhere && <Note><p>{code} starts in {home.name} and is still running in {term.name}. Its sections are chosen there.</p>
      {home.published && <button type="button" className="link" onClick={() => change((p) => ({ ...p, term: home.id }), `Now planning ${home.name}`)}>Go to {home.name}</button>}</Note>}

    {better.length > 0 && <section className="section" aria-labelledby="timetable-better">
      <header><h2 id="timetable-better">{mine.length ? 'Swaps that fit' : 'Times that fit'}</h2></header>
      <ul className="list">{better.map(({ sections, why }) => {
        const fresh = sections.filter((x) => !planned.sections.includes(x.id))
        return <li key={sections.map((x) => x.id).join()}><button type="button" className="item timetable-row" onMouseEnter={() => preview(fresh)} onMouseLeave={() => preview([])} onFocus={() => preview(fresh)} onBlur={() => preview([])}
          onClick={() => { preview([]); change(setSections(code, sections.map((x) => x.id)), `${code} is now ${codes(sections)}`) }}>
          <span className="grow stack tight" style={{ gap: 0 }}>{fresh.map((x) => <span key={x.id} className="strong">{x.code}, {when(x)}</span>)}<span className="small soft">{why}</span></span>
          <span className="link">{mine.length ? 'Swap' : 'Choose'}</span>
        </button></li>
      })}</ul>
    </section>}

    {s?.instructor && <Teacher key={s.instructor} id={s.instructor} code={code} />}

    {!elsewhere && <SectionPicker course={course} only={comp} />}
  </Panel>
}

function Chosen({ s }: { s: Section }) {
  const { uni, ctx, profile, term } = useUni()
  const fit = check(ctx, s, around(ctx, s))
  const place = uni.places.find((p) => p.id === s.place)
  // Another course can still be without a time, and then "nothing overlaps" would claim too much.
  const open = profile.plan.some((p) => p.term === term.id && p.code !== s.course && !p.sections.length)
  return <div className="stack tight">
    <p className="strong">{s.code}</p>
    <span className="meta"><Icon as={Clock} size={13} />{when(s)}</span>
    <span className="meta"><Icon as={MapPin} size={13} />{place?.name ?? (s.meetings === 'async' ? 'Online' : 'Room not announced')}</span>
    {clashes(fit) || fit.tight.length > 0 || fit.unknown ? <Tag tone={clashes(fit) ? 'bad' : 'warn'}>{explain(uni, fit)}</Tag> : <Tag tone="good">{open ? 'Fits the times you have so far' : 'Fits your timetable'}</Tag>}
    {s.status === 'full' && <Tag tone="warn">Full in the sample data. Check for a waitlist</Tag>}
    {s.status === 'cancelled' && <Tag tone="bad">Cancelled. Choose another section</Tag>}
  </div>
}

function Teacher({ id, code }: { id: string; code: string }) {
  const { uni, ctx, profile, change, go } = useUni()
  const [all, setAll] = useState(false)
  const own = summarise(reviewsFor(ctx, { instructor: id, course: code }))
  const sum = own ?? summarise(reviewsFor(ctx, { instructor: id }))
  const who = profOf(uni, id)
  if (!who) return null
  const liked = profile.prefs.instructors.includes(id)
  const themes = sum ? digest(sum) : []
  return <section className="section" aria-labelledby="timetable-teacher">
    <header><h2 id="timetable-teacher"><button type="button" className="link" onClick={() => go({ prof: id })}>{who.name}</button></h2><ProfScore id={id} course={code} /></header>
    {sum ? <>
      <Scale rows={[['Clarity', sum.clarity], ['Organization', sum.organization], ['Fair grading', sum.fairness], ['Difficulty', sum.difficulty]]} />
      <p className="small soft"><Demo>Demo reviews</Demo> {own ? `Of ${code}` : 'Of their other courses'}, {sum.range}.{sum.hours !== null && ` About ${Math.round(sum.hours)} hours a week outside class.`}{sum.few && ` Only ${plural(sum.count, 'review')}, too few to show a pattern.`}</p>
      {themes.length > 0 && <ul className="small stack tight">{themes.slice(0, all ? undefined : 2).map((t) => <li key={t}>{t}</li>)}{themes.length > 2 && !all && <li><button type="button" className="link" onClick={() => setAll(true)}>{plural(themes.length - 2, 'more theme')}</button></li>}</ul>}
    </> : hasReviews(uni) && <p className="small soft">Nobody has reviewed {who.name} yet, so there is nothing to go on here.</p>}
    <label className="check"><input type="checkbox" checked={liked} onChange={() => change((p) => ({ ...p, prefs: { ...p.prefs, instructors: liked ? p.prefs.instructors.filter((x) => x !== id) : [...p.prefs.instructors, id] } }))} />Prefer {who.name} when finding timetables</label>
  </section>
}
