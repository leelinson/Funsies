'use client'
import { Copy, Ellipsis, Pencil, Trash2 } from 'lucide-react'
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { listed } from '../domain/audit'
import { deleteScenario, switchScenario } from '../domain/edit'
import { compareScenarios, type Comparison } from '../domain/roadmap'
import { serious, whatIf } from './DegreeFacts'
import type { Draft } from './DegreePlanForm'
import { CourseLink } from './DegreeRequirements'
import { Icon, Menu, Tag, usePhone } from './kit'
import { credits, num, plural, useUni } from './store'

export function Scenarios({ edit }: { edit: (d: Draft) => void }) {
  const { uni, profile, ctx, change, go } = useUni()
  const phone = usePhone()
  const plans = useMemo(() => compareScenarios(ctx), [ctx])
  const only = (c: Comparison) => c.courses.filter((x) => plans.every((o) => o === c || !o.courses.includes(x)))
  const problems = (c: Comparison) => serious({ ...ctx, audit: c.audit, profile: { ...profile, degree: c.scenario.degree, programs: c.scenario.programs, plan: c.scenario.plan } })
  const names = (c: Comparison) => uni.programs.filter((p) => c.scenario.programs.includes(p.id)).map((p) => p.name)
  const none = <span className="soft">None</span>
  // The key is what decides whether plans differ in a row.
  const rows: { label: string; key: (c: Comparison) => string; cell: (c: Comparison) => ReactNode }[] = [
    { label: 'Degree', key: (c) => c.scenario.degree ?? '', cell: (c) => uni.degrees.find((d) => d.id === c.scenario.degree)?.name ?? 'Not decided yet' },
    { label: 'Programs', key: (c) => names(c).join(), cell: (c) => (names(c).length ? <ul>{names(c).map((n) => <li key={n}>{n}</li>)}</ul> : none) },
    { label: 'Estimated finish', key: (c) => c.projection?.term?.name ?? c.projection?.text ?? '', cell: (c) => <span className="strong">{c.projection ? c.projection.term?.name ?? (c.projection.remaining ? `After ${uni.terms.at(-1)!.name}` : 'Credits already reached') : 'Needs a degree'}</span> },
    { label: 'Credits planned', key: (c) => String(c.addedCredits), cell: (c) => <span className="nums">{credits(uni, c.addedCredits)}{c.audit && <span className="soft small degree-under">{num(uni, c.audit.earned + c.audit.now + c.audit.planned)} of {num(uni, c.audit.total)} in total</span>}</span> },
    { label: 'Requirements still to plan', key: (c) => c.outstanding.map((l) => l.key).join(), cell: (c) => (!c.audit ? <span className="soft">Needs a degree</span> : c.outstanding.length ? <ul>{c.outstanding.map((l) => <li key={l.key}>{l.req.label}{c.outstanding.some((o) => o !== l && o.req.label === l.req.label) && <span className="soft"> {l.group}</span>}</li>)}</ul> : <Tag tone="good">All covered</Tag>) },
    { label: 'Problems in the roadmap', key: (c) => String(problems(c)), cell: (c) => { const n = problems(c); return n ? <Tag tone="warn">{plural(n, 'problem')}</Tag> : none } },
    { label: 'Program rules', key: (c) => c.audit?.warnings.map((w) => w.id).join() ?? '', cell: (c) => (c.audit?.warnings.length ? <ul>{c.audit.warnings.map((w) => <li key={w.id} className="small">{w.text}</li>)}</ul> : c.audit ? <Tag tone="good">No conflicts found</Tag> : <span className="soft">Needs a degree</span>) },
    { label: 'Courses only in this plan', key: (c) => only(c).join(), cell: (c) => (only(c).length ? <ul>{only(c).map((x) => <li key={x}><CourseLink code={x} /></li>)}</ul> : none) },
  ]
  // The finish date is the reason to compare, so it stays on top even when it is equal.
  const same = (r: (typeof rows)[number]) => r.label !== 'Estimated finish' && plans.every((c) => r.key(c) === r.key(plans[0]))
  const [differ, alike] = [rows.filter((r) => !same(r)), rows.filter(same)]
  const head = (c: Comparison) => <div className="degree-plan-head">
    <div><h3>{c.scenario.name}</h3>{c.scenario.active ? <Tag tone="info">Open now</Tag> : <button type="button" className="link" onClick={() => change(switchScenario(c.scenario.id), `Now working on ${c.scenario.name}`)}>Open<span className="sr"> {c.scenario.name}</span> instead</button>}</div>
    <Menu className="icon-btn" label={`Options for ${c.scenario.name}`} trigger={<Icon as={Ellipsis} />}>
      <button type="button" onClick={() => edit({ mode: 'edit', id: c.scenario.id })}><Icon as={Pencil} />Rename or change programs</button>
      {!c.scenario.active && <button type="button" onClick={() => change(deleteScenario(c.scenario.id), `${c.scenario.name} deleted`)}><Icon as={Trash2} />Delete plan</button>}
    </Menu>
  </div>
  const several = plans.length > 1
  return <div className="stack degree-scenarios">
    <section className="section" aria-labelledby="degree-compare">
      <header className="degree-wrap"><div><h2 id="degree-compare">{several ? 'Your plans side by side' : 'One plan so far'}</h2>
        <p className="soft">{several ? 'What differs comes first. All plans share your completed courses.' : 'Make a second version to test a different minor, a lighter load or a term away. Your current plan stays as it is.'}</p></div>
        <button type="button" className="btn primary" onClick={() => edit({ mode: 'new' })}><Icon as={Copy} />Try another version</button></header>
      {several && (phone ? <div className="stack loose">{plans.map((c) => <section key={c.scenario.id} aria-label={c.scenario.name}>{head(c)}
        <dl className="degree-stacked">{[...differ, ...alike].map((r) => <Fragment key={r.label}><dt className="soft small">{r.label}</dt><dd>{r.cell(c)}</dd></Fragment>)}</dl></section>)}</div>
        : <div className="scroll-x degree-scroll" tabIndex={0} role="region" aria-labelledby="degree-compare"><table className="table degree-compare">
          <thead><tr><td />{plans.map((c) => <th key={c.scenario.id} scope="col">{head(c)}</th>)}</tr></thead>
          <tbody>{differ.map((r) => <tr key={r.label}><th scope="row">{r.label}</th>{plans.map((c) => <td key={c.scenario.id}>{r.cell(c)}</td>)}</tr>)}</tbody>
          {!!alike.length && <tbody className="alike"><tr><th scope="rowgroup" colSpan={plans.length + 1}>The same in every plan</th></tr>{alike.map((r) => <tr key={r.label}><th scope="row">{r.label}</th><td colSpan={plans.length}>{r.cell(plans[0])}</td></tr>)}</tbody>}
        </table></div>)}
    </section>
    {profile.degree ? <WhatIfs edit={edit} /> : <p className="soft">Choose a degree in this plan to see how close you are to each program. <button type="button" className="link" onClick={() => edit({ mode: 'edit', id: 'active' })}>Choose a degree</button></p>}
    {several && <p className="soft small">Finish dates are estimates at {credits(uni, profile.pace)} a term. <button type="button" className="link" onClick={() => go({ tab: 'roadmap' })}>Change your pace</button></p>}
  </div>
}

/** How far existing courses already go toward programs the student has not picked. */
function WhatIfs({ edit }: { edit: (d: Draft) => void }) {
  const { uni, ctx } = useUni()
  const [all, setAll] = useState(false)
  const options = useMemo(() => whatIf(ctx), [ctx])
  if (!options.length) return null
  return <section className="section" aria-labelledby="degree-what-if">
    <header><div><h2 id="degree-what-if">What if you added a program?</h2><p className="soft">Your completed and planned courses, checked against each one.</p></div></header>
    <ul className="list">{(all ? options : options.slice(0, 5)).map((o) => <li key={o.program.id} className="degree-what">
      <div className="stack tight"><p><span className="strong">{o.program.name}</span></p>
        <p className="soft small">{o.need > o.have ? `${credits(uni, o.need - o.have)} more to finish it.` : 'Your courses already cover it.'} {o.instead.length ? `Takes the place of ${listed(o.instead)}.` : 'Joins your current programs.'}{!o.fits && ' Still short of a full program mix.'}</p></div>
      <span className="degree-progress"><span className="meter" aria-hidden="true"><i className="d" style={{ width: `${(o.have / o.need) * 100}%` }} /></span><span className="nums small">{num(uni, o.have)} of {credits(uni, o.need)}</span></span>
      <span className="small degree-what-finish"><span className="soft">Finish </span>{o.finish ?? 'unknown'}</span>
      <button type="button" className="btn" onClick={() => edit({ mode: 'new', name: `With ${o.program.name}`, programs: o.programs })}>Try it<span className="sr"> with {o.program.name}</span></button>
    </li>)}</ul>
    {options.length > 5 && <p><button type="button" className="link" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${options.length} programs`}</button></p>}
  </section>
}
