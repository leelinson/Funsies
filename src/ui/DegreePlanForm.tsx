'use client'
import { useId, useState } from 'react'
import { cloneScenario, editPlan } from '../domain/edit'
import { Modal, Note } from './kit'
import { ProgramPicker } from './ProgramPicker'
import { auditOf, useUni } from './store'

export type Draft = { mode: 'new'; name?: string; programs?: string[] } | { mode: 'edit'; id: string }

/** Names a plan and sets what it is checked against. A new one starts as a copy, so the plan it came from is never touched. */
export function PlanForm({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const { uni, profile, change, go } = useUni()
  const id = useId()
  const from = draft.mode === 'edit' && draft.id !== 'active' ? profile.scenarios.find((s) => s.id === draft.id) ?? profile : profile
  const taken = [profile.name, ...profile.scenarios.map((s) => s.name)]
  const fresh = () => { let n = 2; while (taken.includes(`Plan ${n}`)) n++; return `Plan ${n}` }
  const [name, setName] = useState(draft.mode === 'edit' ? from.name : draft.name ?? fresh())
  const [degree, setDegree] = useState(from.degree)
  const [programs, setPrograms] = useState(draft.mode === 'new' ? draft.programs ?? from.programs : from.programs)
  const [tried, setTried] = useState(false)
  const trimmed = name.trim()
  const error = !trimmed ? 'Give this plan a name.' : trimmed !== (draft.mode === 'edit' ? from.name : '') && taken.includes(trimmed) ? 'You already have a plan with this name.' : ''
  const mix = auditOf(uni, { degree, programs, attempts: profile.attempts, plan: from.plan })?.warnings.find((w) => w.id.startsWith('mix:'))
  const save = () => {
    setTried(true)
    if (error) return document.getElementById(id)?.focus()
    const to = { name: trimmed, degree, programs }
    if (draft.mode === 'new') change((p) => editPlan('active', to)(cloneScenario(trimmed)(p)), `Now working on ${trimmed}. ${profile.name} is unchanged`)
    else change(editPlan(draft.id, to), `${trimmed} updated`)
    onClose()
    if (draft.mode === 'new') go({ tab: 'scenarios' })
  }
  const title = draft.mode === 'new' ? 'Try another version' : 'Edit plan'
  return <Modal title={title} label={title} onClose={onClose} footer={<>
    <button type="button" className="btn primary" onClick={save}>{draft.mode === 'new' ? 'Create plan' : 'Save changes'}</button>
    <button type="button" className="btn" onClick={onClose}>Cancel</button>
  </>}>
    {draft.mode === 'new' && <p className="soft">This starts as a copy of {profile.name}. Change anything in it and {profile.name} stays as it is.</p>}
    <div className="field">
      <label htmlFor={id}>Plan name</label>
      <input id={id} className="input" value={name} maxLength={60} aria-invalid={tried && !!error} aria-describedby={tried && error ? `${id}-error` : undefined}
        onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') save() }} />
      {tried && error && <p className="error" id={`${id}-error`}>{error}</p>}
    </div>
    <div className="field">
      <label htmlFor={`${id}-degree`}>Degree</label>
      <select id={`${id}-degree`} className="select" value={degree ?? ''} onChange={(e) => {
        const next = e.target.value || null
        setDegree(next)
        setPrograms(programs.filter((x) => uni.programs.some((p) => p.id === x && next && p.schools.includes(next))))
      }}>
        <option value="">Not decided yet</option>
        {uni.degrees.filter((d) => uni.programs.some((p) => p.schools.includes(d.id))).map((d) => <option key={d.id} value={d.id}>{d.name}, {d.school}</option>)}
      </select>
    </div>
    {degree && <div className="field"><span className="strong">Programs</span>
      <ProgramPicker key={degree} degree={degree} value={programs} onFlip={(p) => setPrograms(programs.includes(p.id) ? programs.filter((x) => x !== p.id) : [...programs, p.id])} /></div>}
    {mix && <Note tone={mix.id === 'mix:short' ? 'info' : 'warn'}>{mix.text}</Note>}
  </Modal>
}
