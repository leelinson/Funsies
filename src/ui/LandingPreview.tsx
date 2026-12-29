'use client'
import { Check as CheckIcon, FlaskConical, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { specific, type Line } from '../domain/audit'
import { NO_FILTERS, discover, facts } from '../domain/discover'
import { dropCourse, planCourse } from '../domain/edit'
import { hasReviews, reviewsFor, summarise } from '../domain/reviews'
import { check, clashes, explain, running, siblings, when } from '../domain/timetable'
import type { Profile, Section } from '../domain/types'
import { Icon, Meter, MeterKey, Score, StatusTag, Tag } from './kit'
import { fullSet, type Demo } from './LandingDemo'
import { credits, courseOf, num, plural, profOf } from './store'
import { NoSections } from './parts'
import { Week } from './Week'

const lectures = (list: Section[]) => list.filter((s) => s.comp === 'LEC' && s.status !== 'cancelled')

/** The whole product in one frame: a requirement, courses for it, who teaches them, the week and the degree. */
export function LandingPreview({ demo, onOpen }: { demo: Demo; onOpen: (p: Profile) => void }) {
  const { uni, ctx, base, profile, term, start } = demo
  const [req, setReq] = useState(start.req)
  const [open, setOpen] = useState<string | null>(start.course)
  /** Lecture being considered for each course, before it is added. */
  const [picks, setPicks] = useState<Record<string, string>>({})

  const lines = ctx.audit!.lines
  const from = (key: string) => base.audit!.lines.find((l) => l.key === key)!
  const wanted = base.audit!.lines.filter((l) => specific(l) && l.status === 'outstanding')
  const needs = [...wanted].sort((a, b) => Number(b.key === start.req) - Number(a.key === start.req)).slice(0, 5)
  const planned = (code: string) => profile.plan.find((p) => p.code === code)
  const found = discover(base, { ...NO_FILTERS, req, offered: true, eligible: true }).results.map((x) => x.course)
  if (req === start.req) found.sort((a, b) => Number(b.code === start.course) - Number(a.code === start.course))
  const courses = [...found.slice(0, 3), ...found.slice(3).filter((c) => planned(c.code))]
  const line = lines.find((l) => l.key === req)!
  const week = running(uni, profile, term.id)

  /** The lecture shown as chosen: the planned one, the one being tried, or the first that fits. */
  const chosen = (code: string) => {
    const list = lectures(siblings(uni, code, term.id))
    const id = planned(code)?.sections.find((s) => list.some((l) => l.id === s)) ?? picks[code] ?? facts(ctx, courseOf(uni, code)!).fitTimes.sets?.find((s) => s.comp === 'LEC')?.id
    return list.find((s) => s.id === id) ?? list[0]
  }
  const place = (s: Section) => {
    const set = fullSet(ctx, s)
    demo.edit(planCourse(s.course, term.id, set.map((x) => x.id)), `${s.course} planned with ${set.map((x) => x.code).join(' and ')}`)
  }
  const pick = (s: Section) => (planned(s.course) ? place(s) : setPicks({ ...picks, [s.course]: s.id }))
  const ghost = open && !planned(open) && chosen(open) ? fullSet(ctx, chosen(open)) : []
  const all = [...week, ...ghost]
  const bad = all.filter((s) => clashes(check(ctx, s, all.filter((x) => x.course !== s.course)))).map((s) => s.id)
  const show = (key: string) => {
    setReq(key)
    setOpen(discover(base, { ...NO_FILTERS, req: key, offered: true, eligible: true }).results[0]?.course.code ?? null)
  }

  return (
    <section className="landing-frame" aria-labelledby="landing-frame-title">
      <header className="landing-bar">
        <h2 id="landing-frame-title">{uni.short} sample student<span>, {profile.programs.map((id) => uni.programs.find((p) => p.id === id)!.name).join(' and ')}</span></h2>
        <span className="demo"><Icon as={FlaskConical} size={12} />Invented student</span>
        {demo.changed && <button type="button" className="btn plain" onClick={() => { demo.reset(); setPicks({}); show(start.req) }}><Icon as={RotateCcw} />Start again</button>}
        <button type="button" className="btn" onClick={() => onOpen(profile)}>Open this plan</button>
      </header>
      <div className="landing-work">
        <div className="landing-col landing-needs">
          <h3>Still needed</h3>
          <ul>{needs.map(({ key }) => {
            const l = lines.find((x) => x.key === key)!
            return <li key={key}><button type="button" className="landing-need" aria-pressed={key === req} onClick={() => show(key)}>
              <span className="between"><span className="strong">{l.req.label}</span><span className="small nums">{l.status === 'outstanding' ? amountOf(demo, l) : <StatusTag status={l.status} />}</span></span>
              <span className="small soft clip">{l.group}</span>
              <Meter line={l} />
            </button></li>
          })}</ul>
          <div className="landing-total">
            <p className="between small"><span>Whole degree</span><span className="nums">{num(uni, ctx.audit!.earned + ctx.audit!.now + ctx.audit!.planned)} of {credits(uni, ctx.audit!.total)}</span></p>
            <Meter line={{ need: ctx.audit!.total, done: ctx.audit!.earned, now: ctx.audit!.now, planned: ctx.audit!.planned }} />
            <MeterKey uni={uni} line={{ done: ctx.audit!.earned, now: ctx.audit!.now, planned: ctx.audit!.planned }} />
          </div>
        </div>

        <div className="landing-col">
          <h3>Courses for {line.req.label}</h3>
          <p className="small soft">{line.req.text}</p>
          <ul className="landing-courses">{courses.map((c) => {
            const on = c.code === open
            const mine = planned(c.code)
            const now = chosen(c.code)
            const rest = running(uni, profile, term.id, c.code)
            return <li key={c.code} className={on ? 'on' : undefined}>
              <button type="button" className="landing-course" aria-expanded={on} onClick={() => setOpen(on ? null : c.code)}>
                <span className="between"><span className="clip"><span className="code">{c.code}</span> <span className="landing-name">{c.title}</span></span>{mine ? <Tag tone="good" icon={CheckIcon}>Planned</Tag> : <span className="small soft">{credits(uni, c.credits)}</span>}</span>
                {!on && <span className="small soft">{facts(base, c).reasons.slice(1, 2)[0] ?? c.about}</span>}
              </button>
              {on && <div className="landing-detail">
                <p className="small">{c.about}</p>
                {!uni.noSections && <fieldset><legend className="sr">Lecture for {c.code}</legend>
                  {lectures(siblings(uni, c.code, term.id)).slice(0, 3).map((s) => {
                    const fit = check(ctx, s, rest)
                    const who = summarise(reviewsFor(ctx, { instructor: s.instructor ?? '-' }))
                    return <label key={s.id} className="landing-section">
                      <input type="radio" name={`landing ${c.code}`} checked={now?.id === s.id} onChange={() => pick(s)} />
                      <span className="grow">
                        <span className="between"><span className="strong">{profOf(uni, s.instructor)?.name ?? 'Instructor not announced'}</span>{s.instructor && hasReviews(uni) && <Score of={who} />}</span>
                        <span className="between small"><span className="soft">{when(s)}</span>
                          {s.status === 'full' && <Tag tone="warn">Full</Tag>}{clashes(fit) ? <Tag tone="bad">Conflict</Tag> : fit.unknown ? <Tag tone="warn">Time not set</Tag> : fit.tight.length ? <Tag tone="warn">Rushed walk</Tag> : <Tag tone="good">Fits</Tag>}</span>
                        {!fit.ok && !fit.unknown && <span className="small">{explain(uni, fit)}</span>}
                      </span>
                    </label>
                  })}
                </fieldset>}
                {mine
                  ? <button type="button" className="btn" onClick={() => demo.edit(dropCourse(c.code), `${c.code} removed`)}>Remove from {term.name}</button>
                  : (now || uni.noSections) && <button type="button" className="btn primary" onClick={() => (now ? place(now) : demo.edit(planCourse(c.code, term.id), `${c.code} planned`))}>Add {c.code} to {term.name}</button>}
              </div>}
            </li>
          })}</ul>
          {!courses.length && <p className="soft">Nothing for this is open to this student in {term.name}. In Pathway you can plan it for a later term.</p>}
        </div>

        <div className="landing-col landing-week">
          <div className="between"><h3>{term.name}</h3>
            {uni.noSections ? null : bad.length ? <Tag tone="bad">Conflict</Tag> : <Tag tone="good">No conflicts</Tag>}</div>
          {uni.noSections ? <><ul className="landing-courses">{profile.plan.map((p) => <li key={p.code}><p><span className="code">{p.code}</span> {courseOf(uni, p.code)!.title}</p></li>)}</ul><NoSections uni={uni} /></> : <Week profile={profile} sections={week} ghost={ghost} bad={bad} instructor={(s) => profOf(uni, s.instructor)?.name}
            onPick={(s) => {
              const own = from(req).status === 'outstanding' && found.some((c) => c.code === s.course) ? req : lines.find((l) => specific(l) && l.items.some((i) => i.course.code === s.course) && wanted.some((w) => w.key === l.key))?.key
              if (own) { setReq(own); setOpen(s.course) }
            }}
            targetsFor={(s) => siblings(uni, s.course, term.id).filter((x) => x.comp === s.comp && x.id !== s.id && x.status !== 'cancelled').map((x) => {
              const fit = check(ctx, x, running(uni, profile, term.id, s.course))
              return { section: x, ok: !clashes(fit), note: explain(uni, fit) || 'Fits' }
            })}
            onMove={(_, to) => place(to)} />}
          <p className="landing-said" role="status">{demo.said || `${plural(profile.plan.length, 'course')} planned.${ghost.length ? ' The dashed one is the course you are looking at.' : ''}`}</p>
        </div>
      </div>
    </section>
  )
}

const amountOf = ({ uni }: Demo, l: Line) => {
  const have = l.done + l.now + l.planned
  return l.unit === 'credits' ? `${num(uni, have)} of ${num(uni, l.need)}` : `${have} of ${l.need} ${l.unit}`
}
