'use client'
import { Moon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { universities } from '../data'
import { encode } from '../domain/discover'
import { project } from '../domain/roadmap'
import type { Profile, University } from '../domain/types'
import { listed } from '../domain/audit'
import { Fold, Icon, IconButton, Logo, Modal, Segmented, Tabs } from './kit'
import { useDemo } from './LandingDemo'
import { LandingPreview } from './LandingPreview'
import { LandingProfs, LandingSearch, LandingWeeks } from './LandingTools'
import { sampleProfile, useStore, type Route, type View } from './store'
import { WallPicture } from './Wall'
import './Landing.css'

const used = (p: Profile) => !!(p.degree || p.programs.length || p.attempts.length || p.plan.length || p.saved.length)

export function Landing({ flipTheme }: { flipTheme: () => void }) {
  const { uni: mine, profile, enter, change, open } = useStore()
  const [id, setId] = useState(mine?.id ?? 'uoft')
  const [tab, setTab] = useState<'degree' | 'courses' | 'professors' | 'timetable'>('degree')
  const uni = universities.find((u) => u.id === id)!
  const demo = useDemo(uni)
  const projection = useMemo(() => project(demo.base), [demo.base])
  /** Waiting for a yes, because opening a sample would replace the visitor's own plan. */
  const [ask, setAsk] = useState<{ plan: Profile; view: View; to?: Partial<Route> } | null>(null)
  const shown = tab === 'professors' && uni.sectionsFrom ? 'degree' : tab
  const returning = mine?.id === id && used(profile)
  useEffect(() => { document.documentElement.dataset.uni = id }, [id])
  useEffect(() => { document.title = 'Pathway: your degree, without the guesswork' }, [])

  const start = () => { enter(id); open('setup', { tab: 'degree' }) }
  const carryOn = () => open('overview')
  const browse = () => { enter(id); open('explore') }
  const sample = (plan: Profile, view: View = 'overview', to?: Partial<Route>) => {
    enter(id)
    let own = false
    // Reads the stored plan of the university just opened; returning it unchanged saves nothing.
    change((p) => { own = used(p) && ![sampleProfile(uni), plan].some((x) => JSON.stringify(x) === JSON.stringify(p)); return p })
    if (own) return setAsk({ plan, view, to })
    enter(id, plan)
    open(view, to)
  }
  const main = returning
    ? <button type="button" className="btn primary big" onClick={carryOn}>Continue your {uni.short} plan</button>
    : <button type="button" className="btn primary big" onClick={start}>Start with your degree</button>

  return (
    <div className="landing">
      <header className="landing-top">
        <span className="brand"><Logo size={22} />Pathway</span>
        <IconButton icon={Moon} label="Switch light or dark" onClick={flipTheme} />
        <button type="button" className="btn" onClick={mine && used(profile) ? carryOn : start}>{mine && used(profile) ? 'Continue planning' : 'Start planning'}</button>
      </header>
      <main>
        <div className="landing-hero">
          <div className="landing-lead">
            <h1>Your degree. Without the guesswork.</h1>
            <div>
              <p className="landing-sub">Find courses, pick professors, build your timetable.</p>
              <div className="landing-pick">                <Segmented label="Your university" value={id} options={universities.map((u) => ({ value: u.id, label: u.name }))} onChange={setId} /></div>
              <div className="row wrap">{main}<button type="button" className="btn big" onClick={() => sample(sampleProfile(uni))}>Try a sample student</button></div>
              <p className="small soft">No account needed. <button type="button" className="link" onClick={browse}>Browse {uni.short} courses</button></p>
            </div>
          </div>
          {projection && <div className="landing-wall"><WallPicture key={id} ctx={demo.base} projection={projection} /><p className="small soft">An invented student's degree. Each block is a course.</p></div>}
        </div>
        <div className="landing-try">
          <h2>Try it</h2>
          <Tabs label="Try it" value={shown} onChange={setTab} options={[{ value: 'degree', label: 'Degree' }, { value: 'courses', label: 'Courses' }, ...(uni.sectionsFrom ? [] : [{ value: 'professors' as const, label: 'Professors' }]), { value: 'timetable', label: 'Timetable' }]} />
          {shown === 'degree' ? <LandingPreview key={id} demo={demo} onOpen={(p) => sample(p)} />
            : shown === 'courses' ? <LandingSearch key={`${id} search`} demo={demo} onMore={(f) => sample(demo.profile, 'explore', { f: encode(f) })} />
            : shown === 'professors' ? <LandingProfs key={`${id} profs`} demo={demo} /> : <LandingWeeks demo={demo} />}
        </div>
      </main>
      <footer className="landing-foot">
        <p><strong>Unofficial.</strong> Not affiliated with either university. Check {listed(universities.map((u) => u.links.audit.name))} before you decide.</p>
        <Coverage uni={uni} />
      </footer>
      {ask && <Modal title={`You already have a ${uni.short} plan`} label="Replace your plan" width={460} onClose={() => setAsk(null)}
        footer={<><button type="button" className="btn primary" onClick={carryOn}>Open my plan</button><button type="button" className="btn danger" onClick={() => { change(() => ask.plan, 'Sample student opened'); open(ask.view, ask.to) }}>Replace it with the sample</button></>}>
        <p>The sample would replace it. You can undo it for a few seconds.</p>
      </Modal>}
    </div>
  )
}

/** Read from the data, so it can never promise more than the app has. */
const Coverage = ({ uni }: { uni: University }) => <Fold summary={`What is covered at ${uni.short}`}>
  <p>{uni.courses.length.toLocaleString('en-CA')} courses and {uni.programs.length} programs, read from {uni.source}. Degree rules for {listed(uni.degrees.filter((d) => !d.listed).map((d) => d.school))}.</p>
  <p>Courses and times only for {listed(uni.degrees.filter((d) => d.listed && uni.programs.some((p) => p.schools.includes(d.id))).map((d) => d.school))}.</p>
</Fold>
