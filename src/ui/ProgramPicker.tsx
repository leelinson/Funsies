'use client'
import { Search } from 'lucide-react'
import { useId, useState } from 'react'
import type { Program, ProgramKind } from '../domain/types'
import { Icon } from './kit'
import { plural, useUni } from './store'

const KIND: Record<ProgramKind, string> = { specialist: 'Specialists', major: 'Majors', minor: 'Minors', concentration: 'Concentrations', focus: 'Focuses', certificate: 'Certificates', dual: 'Dual degrees' }
const STEP = 12
const words = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter(Boolean)
/** What a student can rely on, so nobody picks a program and thinks every rule is watched. In the search only the ones checked less than usual say so. */
const cover = (p: Program) => p.requirements[0]?.id === 'official' ? 'Links to the official page, no automatic check' : p.requirements.every((r) => r.kind === 'manual') ? 'Shows the official wording, no automatic check' : p.partial ? 'Checks some of the rules, the rest is official wording' : p.requirements.some((r) => r.kind === 'manual') ? 'Checks every credit, with a few rules to confirm yourself' : 'Checks every rule'

/** A university has hundreds of programs, so they are searched. The ones already picked stay on top. */
export function ProgramPicker({ degree, value, onFlip }: { degree: string; value: string[]; onFlip: (p: Program) => void }) {
  const { uni } = useUni()
  const id = useId()
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<ProgramKind | ''>('')
  const [size, setSize] = useState(STEP)
  const mine = uni.programs.filter((p) => p.schools.includes(degree))
  const kinds = (Object.keys(KIND) as ProgramKind[]).filter((k) => mine.some((p) => p.kind === k))
  const asked = words(query)
  const first = (p: Program) => Number(!p.name.toLowerCase().startsWith(query.trim().toLowerCase()))
  const found = mine.filter((p) => !value.includes(p.id) && (!kind || p.kind === kind) && (asked.length === 0 || asked.every((w) => words(p.name).some((x) => x.startsWith(w)))))
  if (asked.length) found.sort((a, b) => first(a) - first(b) || a.name.length - b.name.length)
  const row = (p: Program) => <label key={p.id} className="item hoverable"><input type="checkbox" checked={value.includes(p.id)} onChange={() => onFlip(p)} />
    <span className="grow">{p.name}{(value.includes(p.id) || p.partial || p.requirements.every((r) => r.kind === 'manual')) && <span className="small soft programs-sub">{cover(p)}</span>}</span></label>
  return <div className="stack programs">
    {!!value.length && <fieldset><legend>Your programs</legend><div className="list">{mine.filter((p) => value.includes(p.id)).map(row)}</div></fieldset>}
    <div className="programs-tools">
      <div className="programs-find"><Icon as={Search} /><input className="input" type="search" aria-label="Search programs" placeholder={`Search ${mine.length} programs`} value={query} onChange={(e) => { setQuery(e.target.value); setSize(STEP) }} /></div>
      <select className="select" aria-label="Kind of program" value={kind} onChange={(e) => { setKind(e.target.value as ProgramKind | ''); setSize(STEP) }}>
        <option value="">All kinds</option>{kinds.map((k) => <option key={k} value={k}>{KIND[k]}</option>)}</select>
    </div>
    <p className="sr" role="status">{asked.length || kind ? plural(found.length, 'program') : ''}</p>
    {found.length ? <fieldset aria-labelledby={id}><legend id={id} className="small soft">{asked.length || kind ? plural(found.length, 'match', 'matches') : 'All programs'}</legend><div className="list">{found.slice(0, size).map(row)}</div></fieldset>
      : <p className="soft">No program matches. Try a shorter word, or a different kind.</p>}
    {found.length > size && <p><button type="button" className="link" onClick={() => setSize(size + 40)}>Show more programs</button></p>}
  </div>
}
