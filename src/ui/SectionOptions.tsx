'use client'
import { useState } from 'react'
import type { Context } from '../domain/context'
import { consider } from '../domain/edit'
import { check, clashes, components, explain, linked, running, siblings, when } from '../domain/timetable'
import type { Section } from '../domain/types'
import { SectionFit, Tag } from './kit'
import { COMPONENTS } from './parts'
import { profOf, sectionsOf } from './store'

const FEW = 4

/** The sections to look at first: the planned ones, else a set that fits, else the first with what it must be taken with. */
export function firstLook(ctx: Context, code: string, fits?: Section[] | null): string[] {
  const mine = ctx.profile.plan.find((p) => p.code === code && p.term === ctx.term.id)?.sections
  if (mine?.length) return mine
  if (fits) return fits.map((s) => s.id)
  const [first] = siblings(ctx.uni, code, ctx.term.id).filter((s) => s.status !== 'cancelled')
  return first ? consider(ctx, first) : []
}

/**
 * Sections of one course being looked at. `ids` belongs to the screen, which draws them on the calendar and adds them once.
 * The main class is a list; a tutorial or recitation that must go with it is named as such, so two sections never look like two choices.
 */
export function SectionOptions({ ctx, code, ids, onPick }: { ctx: Context; code: string; ids: string[]; onPick: (ids: string[]) => void }) {
  const { uni, profile, term } = ctx
  const [all, setAll] = useState(false)
  const list = siblings(uni, code, term.id)
  const [main, ...parts] = components(uni, code, term.id)
  const now = sectionsOf(uni, ids)
  const rest = running(uni, profile, term.id, code)
  const fitOf = (s: Section) => check(ctx, s, [...rest, ...now.filter((x) => x.comp !== s.comp)])
  const lead = list.filter((s) => s.comp === main && s.status !== 'cancelled')
  const chosen = now.find((s) => s.comp === main)
  const shown = all ? lead : lead.filter((s, i) => i < FEW || s === chosen)
  const pick = (id: string) => onPick(consider(ctx, list.find((s) => s.id === id)!, ids))
  return <div className="options">
    <fieldset><legend className="sr">{COMPONENTS[main] ?? main} for {code}</legend>
      {shown.map((s) => {
        const fit = fitOf(s)
        const who = profOf(uni, s.instructor)?.name ?? s.teacher
        return <label key={s.id} className="option-row">
          <input type="radio" name={`look ${code}`} checked={s === chosen} onChange={() => pick(s.id)} />
          <span className="grow"><span className="strong">{who ?? s.code}</span>{(who || s.topic) && <span className="small soft"> {[who && s.code, s.topic].filter(Boolean).join(', ')}</span>}
            <span className="small soft block">{when(s)}</span>
            {clashes(fit) && <span className="small block">{explain(uni, fit)}</span>}</span>
          {s.status === 'full' && <Tag tone="warn">Full</Tag>}<SectionFit fit={fit} />
        </label>
      })}
    </fieldset>
    {shown.length < lead.length && <button type="button" className="link small" onClick={() => setAll(true)}>{lead.length - shown.length} more</button>}
    {parts.map((comp) => {
      const own = list.filter((s) => s.comp === comp && s.status !== 'cancelled' && (!chosen || linked(chosen, s, list)))
      const at = now.find((s) => s.comp === comp)
      const fit = at && fitOf(at)
      const name = COMPONENTS[comp] ?? comp
      return own.length > 0 && <label key={comp} className="field"><span>Also needs a {name[0].toLowerCase() + name.slice(1)}</span>
        <select className="select" value={at?.id ?? ''} onChange={(e) => pick(e.target.value)}>
          {!at && <option value="" disabled>Choose one</option>}
          {own.map((s) => <option key={s.id} value={s.id}>{s.code}, {when(s)}{clashes(fitOf(s)) ? ', conflict' : s.status === 'full' ? ', full' : ''}</option>)}
        </select>
        {fit && clashes(fit) && <span className="small">{explain(uni, fit)}</span>}</label>
    })}
  </div>
}
