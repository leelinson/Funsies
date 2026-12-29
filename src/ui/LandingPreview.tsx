'use client'
import { Check as CheckIcon, FlaskConical, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { specific, type Line } from '../domain/audit'
import { NO_FILTERS, discover, facts } from '../domain/discover'
import { choose, dropCourse, planCourse } from '../domain/edit'
import { check, clashes, explain, running, siblings } from '../domain/timetable'
import type { Profile } from '../domain/types'
import { Icon, Meter, MeterKey, StatusTag, Tag } from './kit'
import { type Demo } from './LandingDemo'
import { SectionOptions, firstLook } from './SectionOptions'
import { credits, courseOf, num, plural, profOf, sectionsOf } from './store'
import { Week } from './Week'

/** The whole product in one frame: a requirement, courses for it, who teaches them, the week and the degree. */
export function LandingPreview({ demo, onOpen }: { demo: Demo; onOpen: (p: Profile) => void }) {
  const { uni, ctx, base, profile, term, start } = demo
  const [req, setReq] = useState(start.req)
  const [open, setOpen] = useState<string | null>(start.course)
  /** Sections being tried for the open course. Opening, closing or adding anything ends the trial. */
  const [looks, setLooks] = useState<Record<string, string[]>>({})
  const look = (code: string | null) => { setOpen(code); setLooks({}) }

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

  /** What is on the calendar for the open course: the visitor's choice, the planned sections, or a set that fits. */
  const looking = (code: string) => looks[code] ?? firstLook(ctx, code, facts(ctx, courseOf(uni, code)!).fitTimes.sets)
  const ids = open ? looking(open) : []
  const same = !!open && !!planned(open) && ids.every((id) => planned(open)!.sections.includes(id))
  const ghost = open && !same ? sectionsOf(uni, ids) : []
  const kept = same ? week : week.filter((s) => s.course !== open)
  const all = [...kept, ...ghost]
  const bad = all.filter((s) => clashes(check(ctx, s, all.filter((x) => x.course !== s.course)))).map((s) => s.id)
  const show = (key: string) => {
    setReq(key)
    look(discover(base, { ...NO_FILTERS, req: key, offered: true, eligible: true }).results[0]?.course.code ?? null)
  }

  return (
    <section className="landing-frame" aria-labelledby="landing-frame-title">
      <header className="landing-bar">
        <h3 id="landing-frame-title">{uni.short} sample student<span>, {profile.programs.map((id) => uni.programs.find((p) => p.id === id)!.name).join(' and ')}</span></h3>
        <span className="demo"><Icon as={FlaskConical} size={12} />Sample data</span>
        {demo.changed && <button type="button" className="btn plain" onClick={() => { demo.reset(); show(start.req) }}><Icon as={RotateCcw} />Start again</button>}
        <button type="button" className="btn" onClick={() => onOpen(profile)}>Open this plan</button>
      </header>
      <div className="landing-work">
        <div className="landing-col landing-needs">
          <h4>Still Needed</h4>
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
          <h4>Courses for {line.req.label}</h4>
          <ul className="landing-courses">{courses.map((c) => {
            const on = c.code === open
            const mine = planned(c.code)
            return <li key={c.code} className={on ? 'on' : undefined}>
              <button type="button" className="landing-course" aria-expanded={on} onClick={() => look(on ? null : c.code)}>
                <span className="between"><span className="clip"><span className="code">{c.code}</span> <span className="landing-name">{c.title}</span></span>{mine ? <Tag tone="good" icon={CheckIcon}>Planned</Tag> : <span className="small soft">{credits(uni, c.credits)}</span>}</span>
              </button>
              {on && <div className="landing-detail">
                <SectionOptions ctx={ctx} code={c.code} ids={ids} onPick={(next) => setLooks({ [c.code]: next })} />
                <div className="row wrap">
                  {!same && <button type="button" className="btn primary" disabled={!ids.length} onClick={() => { demo.edit(planCourse(c.code, term.id, ids), `${c.code} planned with ${ghost.map((x) => x.code).join(' and ')}`); setLooks({}) }}>{mine ? 'Use these times' : `Add ${c.code} to ${term.name}`}</button>}
                  {same ? <button type="button" className="btn" onClick={() => { demo.edit(dropCourse(c.code), `${c.code} removed`); look(null) }}>Remove from {term.name}</button>
                    : <button type="button" className="btn plain" onClick={() => look(null)}>Cancel</button>}
                </div>
              </div>}
            </li>
          })}</ul>
          {!courses.length && <p className="soft">Nothing open in {term.name}.</p>}
        </div>

        <div className="landing-col landing-week">
          <div className="between"><h4>{term.name}</h4>
            {bad.length ? <Tag tone="bad">Conflict</Tag> : <Tag tone="good">No conflicts</Tag>}</div>
          <Week profile={profile} sections={kept} ghost={ghost} bad={bad} instructor={(s) => profOf(uni, s.instructor)?.name}
            onPick={(s) => {
              const own = from(req).status === 'outstanding' && found.some((c) => c.code === s.course) ? req : lines.find((l) => specific(l) && l.items.some((i) => i.course.code === s.course) && wanted.some((w) => w.key === l.key))?.key
              if (own) { setReq(own); look(s.course) }
            }}
            targetsFor={(s) => siblings(uni, s.course, term.id).filter((x) => x.comp === s.comp && x.id !== s.id && x.status !== 'cancelled').map((x) => {
              const fit = check(ctx, x, running(uni, profile, term.id, s.course))
              return { section: x, ok: !clashes(fit), note: explain(uni, fit) || 'Fits' }
            })}
            onMove={(_, to) => { const { edit, say } = choose(ctx, to); demo.edit(edit, say); setLooks({}) }} />
          <p className="landing-said" role="status">{ghost.length > 0 ? `Trying ${open} ${ghost.map((x) => x.code).join(' and ')}. ` : ''}{demo.said || `${plural(profile.plan.length, 'course')} planned`}</p>
        </div>
      </div>
    </section>
  )
}

const amountOf = ({ uni }: Demo, l: Line) => {
  const have = l.done + l.now + l.planned
  return l.unit === 'credits' ? `${num(uni, have)} of ${num(uni, l.need)}` : `${have} of ${l.need} ${l.unit}`
}
