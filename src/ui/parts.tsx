'use client'
import { Bookmark, CalendarPlus, Check, ChevronDown, Clock, ExternalLink, GitCompareArrows, MapPin, Trash2 } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { facts } from '../domain/discover'
import { choose, dropCourse, moveCourse, planCourse, toggleSaved } from '../domain/edit'
import { externalSources, hasReviews, reviewsFor, summarise } from '../domain/reviews'
import { offering, offeringText, runsIn } from '../domain/roadmap'
import { around, check, clashes, components, explain, seatText, when } from '../domain/timetable'
import type { Course, Section, University } from '../domain/types'
import { Icon, IconButton, Menu, Score, Tag } from './kit'
import { hue, profOf, useUni } from './store'

export const COMPONENTS: Record<string, string> = { LEC: 'Lecture', TUT: 'Tutorial', PRA: 'Practical', RCT: 'Recitation', LAB: 'Lab' }

/** Course code with its colour. The colour appears only once the course is in the plan. */
export function Code({ code }: { code: string }) {
  const { profile } = useUni()
  return <span className="row" style={{ gap: 7, display: 'inline-flex' }}>
    {profile.plan.some((p) => p.code === code) && <i className={`dot ${hue(profile, code)}`} aria-hidden="true" />}<span className="code">{code}</span>
  </span>
}

export function SaveCourse({ code, words }: { code: string; words?: boolean }) {
  const { profile, change } = useUni()
  const on = profile.saved.includes(code)
  const flip = () => change(toggleSaved(code), on ? `${code} removed from saved` : `${code} saved`)
  return words
    ? <button type="button" className="btn" aria-pressed={on} onClick={flip}><Icon as={Bookmark} />{on ? 'Saved' : 'Save'}</button>
    : <IconButton icon={Bookmark} label={on ? `Remove ${code} from saved` : `Save ${code}`} aria-pressed={on} onClick={flip} />
}

/**
 * Adds a course to the term being planned, with sections that fit when there are any, or shows where it is planned.
 * The menu moves it to another term or takes it out.
 */
export function AddCourse({ course, primary }: { course: Course; primary?: boolean }) {
  const { uni, profile, term, change, ctx } = useUni()
  const planned = profile.plan.find((p) => p.code === course.code)
  const had = profile.attempts.some((a) => a.code === course.code)
  const offered = uni.sections.some((s) => s.course === course.code && s.term === term.id && s.status !== 'cancelled')
  // A course that doesn't run in the term being planned leads with the next one it does run in.
  const later = uni.terms.slice(uni.terms.indexOf(term) + 1)
  const target = offering(uni, course, term) !== 'unusual' ? term : later.find((t) => offering(uni, course, t) !== 'unusual') ?? term
  const add = () => {
    if (target !== term) return change(planCourse(course.code, target.id), `${course.code} added to ${target.name}`)
    const sets = facts(ctx, course).fitTimes.sets
    change(planCourse(course.code, term.id, sets?.map((s) => s.id)), sets
      ? `${course.code} added to ${term.name} with ${sets.map((s) => s.code).join(' and ')}`
      : `${course.code} added to ${term.name}${offered ? '. No times fit yet' : ''}`)
  }
  const elsewhere = uni.terms.filter((t) => t.id !== (planned?.term ?? target.id))
  const terms = elsewhere.map((t) => (
    <button key={t.id} type="button" onClick={() => change(planned ? moveCourse(course.code, t.id) : planCourse(course.code, t.id), `${course.code} ${planned ? 'moved' : 'added'} to ${t.name}`)}>
      <span className="grow">{t.name}</span><span className="soft tiny">{offeringText(uni, course, t)}</span>
    </button>
  ))
  // Adding swaps the button for a menu and removing swaps it back, so focus follows instead of dropping to the page.
  const shell = useRef<HTMLSpanElement>(null)
  const was = useRef(!!planned)
  useLayoutEffect(() => {
    if (was.current === !!planned) return
    was.current = !!planned
    if (!document.activeElement || document.activeElement === document.body) shell.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [planned])
  if (planned) return <span ref={shell} className="split"><Menu label={`${course.code} is planned for ${uni.terms.find((t) => t.id === planned.term)!.name}. Change`} trigger={<><Icon as={Check} />{uni.terms.find((t) => t.id === planned.term)!.name}<Icon as={ChevronDown} size={14} /></>}>
    <button type="button" onClick={() => change(dropCourse(course.code), `${course.code} removed from your plan`)}><Icon as={Trash2} />Remove from plan</button><hr /><h3>Move to</h3>{terms}
  </Menu></span>
  if (had) return null
  return <span ref={shell} className="split">
    <button type="button" className={`btn${primary ? ' primary' : ''}`} onClick={add}><Icon as={CalendarPlus} /><span>Add<span className="sr"> {course.code}</span>{primary || target !== term ? ` to ${target.name}` : <span className="sr"> to {term.name}</span>}</span></button>
    <Menu className={`btn${primary ? ' primary' : ''}`} label={`Add ${course.code} to another term`} trigger={<Icon as={ChevronDown} size={14} />}><h3>Add to</h3>{terms}</Menu>
  </span>
}

/** Ratings Pathway may not show, one click away. */
export const RatingsLink = ({ uni, name }: { uni: University; name: string }) => externalSources(uni, name).map((x) => (
  <a key={x.id} className="link small ratings-out" href={x.url} target="_blank" rel="noreferrer">{x.name}<Icon as={ExternalLink} size={13} /><span className="sr"> for {name} (opens in a new tab)</span></a>))

/** Average teaching score of one instructor, for one course when enough reviews are about it, or where to find ratings when Pathway has none. */
export function ProfScore({ id, course }: { id: string; course?: string }) {
  const { uni, ctx } = useUni()
  if (!hasReviews(uni)) return <RatingsLink uni={uni} name={profOf(uni, id)!.name} />
  const own = course ? summarise(reviewsFor(ctx, { instructor: id, course })) : null
  return <Score of={own && !own.few ? own : summarise(reviewsFor(ctx, { instructor: id }))} />
}

/** Seats taken on the day they were read, and a warning once none are left. */
export function Seats({ s }: { s: Section }) {
  const { uni } = useUni()
  const text = seatText(uni, s)
  return <>{s.status === 'full' && <Tag tone="warn">Full</Tag>}{text && <span className="small soft">{text}</span>}</>
}

/** Says why there are no class times, and where they are. */
export function NoSections({ uni }: { uni: University }) {
  return <p className="soft">{uni.noSections} <a className="link" href={uni.links.sections.url} target="_blank" rel="noreferrer">Open {uni.links.sections.name}<span className="sr"> (opens in a new tab)</span></a></p>
}

/**
 * Every section of a course in the term being planned, with who teaches it and whether it fits, chosen in place.
 * Used by the course panel and by the timetable, so both change the same plan.
 */
export function SectionPicker({ course, only }: { course: Course; /** One component, such as LEC. */ only?: string }) {
  const { uni, profile, term, change, go, ctx } = useUni()
  const planned = profile.plan.find((p) => p.code === course.code && p.term === term.id)
  const comps = components(uni, course.code, term.id).filter((c) => !only || c === only)
  if (uni.noSections) return <NoSections uni={uni} />
  if (!comps.length) return <p className="soft">No sections published for {term.name}{course.seasons.includes(term.season) ? ' yet' : `. ${runsIn(uni, course)}`}.</p>
  const pick = (s: Section) => { const { edit, say } = choose(ctx, s); change(edit, say) }
  return <div className="stack loose">{comps.map((comp) => {
    const list = uni.sections.filter((s) => s.course === course.code && s.term === term.id && s.comp === comp)
    const profs = [...new Set(list.flatMap((s) => s.instructor ?? []))]
    return <fieldset key={comp} className="picker">
      <legend className="sr">{COMPONENTS[comp] ?? comp} for {course.code}</legend>
      <div className="between"><h3 aria-hidden="true">{COMPONENTS[comp] ?? comp}</h3>
        {profs.length > 1 && <button type="button" className="btn plain" onClick={() => go({ compare: `profs:${profs.slice(0, 3)}` })}><Icon as={GitCompareArrows} />Compare professors</button>}</div>
      {list.map((s) => {
        const on = !!planned?.sections.includes(s.id)
        const fit = check(ctx, s, around(ctx, s))
        const who = profOf(uni, s.instructor)
        const where = uni.places.find((p) => p.id === s.place)
        return <div key={s.id} className={`option${on ? ' on' : ''}`}>
          <label>
            <input type="radio" name={`${course.code} ${comp}`} checked={on} disabled={s.status === 'cancelled'} onChange={() => pick(s)} />
            <span className="grow stack tight">
              <span className="between"><span className="strong">{s.code}</span>
                {s.status === 'cancelled' ? <Tag tone="bad">Cancelled</Tag> : clashes(fit) ? <Tag tone="bad">Conflict</Tag> : fit.unknown ? <Tag tone="warn">Time not set</Tag> : fit.tight.length ? <Tag tone="warn">Rushed walk</Tag> : <Tag tone="good">Fits</Tag>}</span>
              <span className="meta"><Icon as={Clock} size={13} />{when(s)}</span>
              {where && <span className="meta"><Icon as={MapPin} size={13} />{where.name}</span>}
              {(clashes(fit) || !!fit.tight.length) && <span className="small">{explain(uni, fit)}</span>}
              <Seats s={s} />
              {s.links && <span className="small soft">Goes with {s.links.join(' or ')}</span>}
            </span>
          </label>
          {who ? <div className="option-prof"><button type="button" className="link" onClick={() => go({ prof: who.id })}>{who.name}</button><ProfScore id={who.id} course={course.code} />{s.also && <span className="soft small">with {s.also.map((id) => profOf(uni, id)?.name).join(', ')}</span>}</div>
            : comp === 'LEC' && <div className="option-prof soft small">Instructor not announced</div>}
        </div>
      })}
    </fieldset>
  })}</div>
}
