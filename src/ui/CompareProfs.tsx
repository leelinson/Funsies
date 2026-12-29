'use client'
import { X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { facts } from '../domain/discover'
import { check, clashes, running } from '../domain/timetable'
import type { Instructor, Section } from '../domain/types'
import { FitTag, Icon, IconButton, MiniWeek, Modal } from './kit'
import { surname, teaches } from './ProfessorsFind'
import { RatingsLink } from './parts'
import { SectionChoice } from './ProfessorsParts'
import { courseOf, profOf, useUni } from './store'
import './Professors.css'

const MOST = 3

export function CompareProfs({ ids }: { ids: string[] }) {
  const { uni, profile, term, ctx, go } = useUni()
  const people = [...new Set(ids)].flatMap((id) => profOf(uni, id) ?? []).slice(0, MOST)
  const now = new Map(people.map((p) => [p.id, teaches(uni, p.id, term.id)]))
  const all = [...now.values()].flat()
  // Courses at least two of them teach, starting with one the student already planned or saved.
  const shared = [...new Set(all.map((s) => s.course))]
    .map((code) => ({ code, count: people.filter((p) => now.get(p.id)!.some((s) => s.course === code)).length, mine: facts(ctx, courseOf(uni, code)!).fit.status === 'taken' ? -1 : profile.plan.some((p) => p.code === code) ? 2 : profile.saved.includes(code) ? 1 : 0 }))
    .filter((x) => x.count > 1).sort((a, b) => b.count - a.count || b.mine - a.mine)
  const [picked, setPicked] = useState<string | null>(null)
  const course = picked !== null && (picked === '' || shared.some((x) => x.code === picked)) ? picked : shared[0]?.code ?? ''
  const show = (next: string[]) => go({ compare: `profs:${next}` }, true)
  const others = uni.instructors.filter((i) => !people.includes(i))
  const same = others.filter((i) => teaches(uni, i.id, term.id).some((s) => all.some((x) => x.course === s.course)))
  const rest = others.filter((i) => !same.includes(i)).sort((a, b) => surname(a).localeCompare(surname(b)))

  const row = (label: string, cell: (p: Instructor) => ReactNode, className = '') => (
    <tr role="row" className={className}><th role="rowheader" scope="row">{label}</th>{people.map((p) => <td key={p.id} role="cell">{cell(p)}</td>)}</tr>
  )
  return <Modal className="prof-compare" title="Compare professors" label="Compare professors" width={people.length > 2 ? 1120 : 880} onClose={() => go({ compare: undefined }, true)}>
    <div className="prof-compare-top">
      {!!shared.length && <label className="field"><span>Course</span><select className="select" value={course} onChange={(e) => { setPicked(e.target.value) }}>
        {shared.map((x) => <option key={x.code} value={x.code}>{x.code} {courseOf(uni, x.code)!.title}</option>)}<option value="">Everything they teach</option></select>{course && <FitTag fit={facts(ctx, courseOf(uni, course)!).fit} />}</label>}
      {people.length < MOST && <label className="field"><span>Add a professor</span><select className="select" value="" onChange={(e) => show([...people.map((p) => p.id), e.target.value])}>
        <option value="" disabled>Choose someone</option>
        {!!same.length && <optgroup label="Teaches the same course">{same.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</optgroup>}
        <optgroup label={same.length ? 'Everyone else' : 'All professors'}>{rest.map((i) => <option key={i.id} value={i.id}>{i.name}, {i.dept}</option>)}</optgroup></select></label>}
    </div>

    {!people.length ? <p className="soft">Add two professors to see them side by side.</p> : <table role="table" className="prof-table" style={{ '--n': people.length } as React.CSSProperties}>
      <thead role="rowgroup"><tr role="row"><td role="cell" className="prof-corner"><span className="sr">Topic</span></td>{people.map((p) => <th key={p.id} role="columnheader" scope="col">
        <span className="between"><button type="button" className="link prof-link" onClick={() => go({ compare: undefined, prof: p.id })}>{p.name}</button>
          {people.length > 1 && <IconButton icon={X} size={14} label={`Remove ${p.name}`} onClick={() => show(people.filter((x) => x !== p).map((x) => x.id))} />}</span>
        <span className="small soft">{p.title}</span></th>)}</tr></thead>
      <tbody role="rowgroup">
        {row(`Sections in ${term.name}`, (p) => <Choices list={now.get(p.id)!.filter((s) => !course || s.course === course)} course={course} />, 'prof-sections')}
        {row('Ratings', (p) => <RatingsLink uni={uni} name={p.name} />)}
      </tbody>
    </table>}
  </Modal>
}

/** Their sections with a picture of the week each would make. */
function Choices({ list, course }: { list: Section[]; course: string }) {
  const { uni, profile, term, ctx } = useUni()
  if (!list.length) return <span className="soft">Not teaching {course || 'any section'} in {term.name}</span>
  const chosen = list.find((s) => profile.plan.some((p) => p.sections.includes(s.id)))
  const best = chosen ?? list.find((s) => check(ctx, s).ok) ?? list[0]
  const week = running(uni, profile, term.id, best.course)
  return <div className="stack">
    <figure className="prof-week"><MiniWeek profile={profile} sections={chosen ? [...week, chosen] : week} ghost={chosen ? [] : [best]} blocks={profile.blocks} bad={clashes(check(ctx, best)) ? [best.id] : []} tall={72} />
      <figcaption className="small soft">Your week with {course ? best.code : `${best.course} ${best.code}`}</figcaption></figure>
    {[...Map.groupBy(list, (s) => s.course)].map(([code, sections]) => <div key={code} className="stack tight">{!course && <p className="small strong">{code}</p>}{sections.map((s) => <SectionChoice key={s.id} section={s} />)}</div>)}
  </div>
}
