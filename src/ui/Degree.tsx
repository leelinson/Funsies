'use client'
import { ChevronDown, Layers, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { switchScenario } from '../domain/edit'
import './Degree.css'
import { serious } from './DegreeFacts'
import { PlanForm, type Draft } from './DegreePlanForm'
import { Requirements } from './DegreeRequirements'
import { Roadmap } from './DegreeRoadmap'
import { Scenarios } from './DegreeScenarios'
import { Icon, Menu, Tabs } from './kit'
import { useUni } from './store'

type Tab = 'requirements' | 'roadmap' | 'scenarios'

export function Degree() {
  const { profile, degree, programs, route, ctx, change, go } = useUni()
  const [form, setForm] = useState<Draft | null>(null)
  const tab: Tab = route.tab === 'roadmap' || route.tab === 'scenarios' ? route.tab : 'requirements'
  const issues = serious(ctx)
  return <div className="page degree">
    <header className="page-head">
      <div>
        <h1>My degree</h1>
        <p>{degree ? [degree.name, ...programs.map((p) => p.name)].join(', ') : 'Plan your terms now. Add your degree when you know it.'}</p>
      </div>
      <Menu label={`Plan: ${profile.name}. Switch plan`} trigger={<><Icon as={Layers} /><span className="clip degree-plan-name">{profile.name}</span><Icon as={ChevronDown} size={14} /></>}>
        <h3>Your plans</h3>
        <button type="button" role="menuitemradio" aria-checked><span className="grow clip">{profile.name}</span><span className="soft tiny">Open now</span></button>
        {profile.scenarios.map((s) => <button key={s.id} type="button" role="menuitemradio" aria-checked={false} onClick={() => change(switchScenario(s.id), `Now working on ${s.name}`)}><span className="clip">{s.name}</span></button>)}
        <hr />
        <button type="button" onClick={() => setForm({ mode: 'new' })}><Icon as={Plus} />Try another version</button>
        <button type="button" onClick={() => setForm({ mode: 'edit', id: 'active' })}><Icon as={Pencil} />Rename or change programs</button>
      </Menu>
    </header>
    <Tabs<Tab> label="My degree" value={tab} onChange={(t) => go({ tab: t === 'requirements' ? undefined : t })} options={[
      { value: 'requirements', label: 'Requirements' },
      { value: 'roadmap', label: <>Roadmap{!!issues && <span className="count degree-issues">{issues}<span className="sr"> {issues === 1 ? 'problem' : 'problems'}</span></span>}</> },
      { value: 'scenarios', label: <>Compare plans{!!profile.scenarios.length && <span className="count degree-tab-count">{profile.scenarios.length + 1}</span>}</> },
    ]} />
    {tab === 'requirements' ? <Requirements /> : tab === 'roadmap' ? <Roadmap /> : <Scenarios edit={setForm} />}
    {form && <PlanForm draft={form} onClose={() => setForm(null)} />}
  </div>
}
