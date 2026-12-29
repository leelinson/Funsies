'use client'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { countable } from '../domain/audit'
import { NO_FILTERS, encode } from '../domain/discover'
import { carried, type Projection } from '../domain/roadmap'
import type { Attempt, Term } from '../domain/types'
import { inTerm, years } from './DegreeFacts'
import { Icon } from './kit'
import { pathOf } from './OverviewFacts'
import type { Context } from '../domain/context'
import { courseOf, credits, hue, num, useUni } from './store'
import './Wall.css'

const NEAR = 4
type Brick = { code: string; credits: number; stage: 'done' | 'now' | 'planned' }
type Column = { key: string; name: string; term?: Term; bricks: Brick[]; open: number }

/** The student's own wall, where a block opens its course and a gap leads to courses that could fill it. */
export function Wall({ projection }: { projection: Projection }) {
  const { ctx, go, open } = useUni()
  return <WallPicture ctx={ctx} projection={projection} onCourse={(course) => go({ course, prof: undefined })}
    onGap={(now) => (now ? open('explore', { f: encode({ ...NO_FILTERS, counts: true, offered: true }) }) : open('degree', { tab: 'roadmap' }))} />
}

/** The whole degree in one picture: a column for each term, a block for each course, as tall as its credits. */
export function WallPicture({ ctx, projection, short, onCourse, onGap }: { ctx: Context; projection: Projection; /** Starts with the terms around now. */ short?: boolean; onCourse?: (code: string) => void; onGap?: (now: boolean) => void }) {
  const { uni, profile, term, audit } = ctx
  const [all, setAll] = useState(!short)
  const unit = uni.creditStep === '0.5' ? 0.5 : 4
  const steps = pathOf(ctx, projection)
  const { items } = countable(uni, profile.attempts, profile.plan)
  const brick = (a: Attempt, part = 1): Brick[] => {
    const hit = items.find((i) => i.course.code === a.code && i.stage !== 'planned')
    return hit ? [{ code: a.code, credits: hit.course.credits * part, stage: a.status }] : []
  }
  const half = new Set(uni.terms.flatMap((t) => carried(uni, profile.attempts, t.id).map((c) => c.attempt.code)))
  const { years: list, undated } = years(uni, profile.attempts)
  const early = undated.flatMap((a) => brick(a))
  const every: Column[] = [
    ...(early.length ? [{ key: 'early', name: 'Earlier', bricks: early, open: 0 }] : []),
    ...list.flatMap((y) => y.columns.flat()).map((c): Column => ({
      key: c.key, name: c.name, term: c.term, open: steps.find((s) => s.term && s.term.id === c.term?.id)?.open ?? 0,
      bricks: [
        ...c.attempts.flatMap((a) => brick(a, half.has(a.code) ? 0.5 : 1)),
        ...(c.term ? [...carried(uni, profile.attempts, c.term.id).flatMap((x) => brick(x.attempt, 0.5)),
          ...inTerm(uni, profile.plan, c.term.id).courses.filter((x) => items.some((i) => i.course === x.course)).map((x): Brick => ({ code: x.course.code, credits: x.credits, stage: 'planned' }))] : []),
      ],
    })).filter((c) => c.bricks.length || c.open || c.term?.id === term.id),
    ...steps.filter((s) => !s.term).map((s): Column => ({ key: 'later', name: 'Later', bricks: [], open: s.open })),
  ]
  const from = Math.max(0, every.findIndex((c) => c.term?.id === term.id) - 2)
  const columns = all ? every : every.slice(from, from + NEAR)
  const now = columns.findIndex((c) => c.term?.id === term.id)
  const size = (n: number) => ({ '--n': n / unit }) as React.CSSProperties
  const total = (c: Column) => c.bricks.reduce((t, b) => t + b.credits, 0)
  return <figure className={`wall${all ? '' : ' near'}`} aria-label="Your degree, term by term">
    <ol className="wall-terms">{columns.map((c, i) => <li key={c.key} className={i === now ? 'now' : undefined}>
      <div className="wall-stack">
        {c.open > 0 && <button type="button" className="wall-open" disabled={!onGap} aria-label={i === now ? `Find courses for the ${credits(uni, c.open)} still open in ${c.name}` : `Plan ${credits(uni, c.open)} in ${c.name}`}
          onClick={() => onGap?.(i === now)}>
          {Array.from({ length: Math.ceil(c.open / unit) }, (_, k) => <i key={k} style={size(Math.min(unit, c.open - k * unit))}>{i === now && <Icon as={Plus} />}</i>)}
        </button>}
        {c.bricks.toReversed().map((b) => <button key={b.code} type="button" className={`wall-brick ${hue(profile, b.code)} ${b.stage}`} style={size(b.credits)} title={courseOf(uni, b.code)?.title}
          aria-label={`${b.code} ${courseOf(uni, b.code)?.title ?? ''}, ${{ done: 'completed', now: 'in progress', planned: 'planned' }[b.stage]}`} disabled={!onCourse} onClick={() => onCourse?.(b.code)}><span>{b.code}</span></button>)}
      </div>
      <p><span className="wall-name">{c.name}</span><span className="wall-short" aria-hidden="true">{c.name.replace(/^(\w)\w* \d\d(\d\d)$/, '$1$2')}</span><span className="soft nums wall-sum">{total(c) ? credits(uni, total(c)) : 'Open'}</span></p>
    </li>)}</ol>
    <figcaption className="wall-key">
      {([['done', 'Earned', audit!.earned], ['now', 'In progress', audit!.now], ['planned', 'Planned', audit!.planned], ['open', 'Still to plan', projection.remaining]] as const).map(([k, label, n]) => n > 0 && <span key={k}><i className={k} aria-hidden="true" />{label} <b>{num(uni, n)}</b></span>)}
      <span>of <b>{credits(uni, audit!.total)}</b></span>
    </figcaption>
    {short && every.length > NEAR && <button type="button" className="btn wall-all" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer terms' : `Show all ${every.length} terms`}</button>}
  </figure>
}
