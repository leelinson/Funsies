'use client'
import { FlaskConical, Moon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { universities } from '../data'
import { encode } from '../domain/discover'
import { project } from '../domain/roadmap'
import type { Profile, University, UniversityId } from '../domain/types'
import { listed } from '../domain/audit'
import { Fold, Icon, IconButton, Logo, Modal, Segmented, Tabs, Tag } from './kit'
import { useDemo } from './LandingDemo'
import { LandingPreview } from './LandingPreview'
import { LandingProfs, LandingSearch, LandingWeeks } from './LandingTools'
import { sampleProfile, useStore, type Route, type View } from './store'
import { WallPicture } from './Wall'
import './Landing.css'

const used = (p: Profile) => !!(p.degree || p.programs.length || p.attempts.length || p.plan.length || p.saved.length)

export function Landing({ flipTheme }: { flipTheme: () => void }) {
  const { user, uni: mine, profile, enter, change, open } = useStore()
  const [id, setId] = useState(mine?.id ?? 'uoft')
  const [tab, setTab] = useState<'degree' | 'courses' | 'professors' | 'timetable'>('degree')
  const uni = universities.find((u) => u.id === id)!
  const demo = useDemo(uni)
  const projection = useMemo(() => project(demo.base), [demo.base])
  /** Waiting for a yes, because opening a sample would replace the visitor's own plan. */
  const [ask, setAsk] = useState<{ plan: Profile; view: View; to?: Partial<Route> } | null>(null)
  const returning = mine?.id === id && used(profile)
  useEffect(() => { document.documentElement.dataset.uni = id }, [id])
  useEffect(() => { document.title = 'Pathway: your degree, without the guesswork' }, [])

  const start = () => { enter(id); open('setup', { tab: 'degree' }) }
  const carryOn = () => open('overview')
  const browse = (to: UniversityId) => { enter(to); open('explore') }
  const jump = (to: string) => document.getElementById(to)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  const sample = (plan: Profile, view: View = 'overview', to?: Partial<Route>) => {
    enter(id)
    let own = false
    // Reads the stored plan of the university just opened; returning it unchanged saves nothing.
    change((p) => { own = used(p) && ![sampleProfile(uni), plan].some((x) => JSON.stringify(x) === JSON.stringify(p)); return p })
    if (own) return setAsk({ plan, view, to })
    enter(id, plan)
    open(view, to)
  }
  return (
    <div className="landing">
      <header className="landing-top">
        <span className="brand"><Logo size={22} />Pathway</span>
        <nav aria-label="On this page"><button type="button" onClick={() => jump('features')}>Features</button><button type="button" onClick={() => jump('universities')}>Universities</button></nav>
        <IconButton icon={Moon} label="Switch light or dark" onClick={flipTheme} />
        <button type="button" className="btn" onClick={mine && used(profile) ? carryOn : user ? start : () => { enter(id); open('overview') }}>{!user ? 'Log in' : mine && used(profile) ? `Back to my ${mine.short} plan` : 'Start planning'}</button>
      </header>
      <main>
        <div className="landing-hero">
          <div className="landing-lead">
            <h1>Your Degree. Without the Guesswork.</h1>
            <p className="landing-sub">Discover courses, compare professors, understand your requirements and build your timetable, all in one place.</p>
            <div className="landing-pick"><Segmented label="Your university" value={id} options={universities.map((u) => ({ value: u.id, label: u.name }))} onChange={setId} /></div>
            <div className="row wrap">{returning
              ? <button type="button" className="btn primary big" onClick={carryOn}>Continue your {uni.short} plan</button>
              : <button type="button" className="btn primary big" onClick={start}>Start planning</button>}
              <button type="button" className="btn big" onClick={() => sample(sampleProfile(uni))}>Explore a demo plan</button></div>
            <p className="small soft"><button type="button" className="link" onClick={() => browse(id)}>Browse {uni.short} courses</button></p>
          </div>
          {projection && <section className="landing-frame landing-wall" aria-label="A sample degree">
            <header className="landing-bar"><h2>{listed(demo.base.profile.programs.map((p) => uni.programs.find((x) => x.id === p)!.name))}</h2><span className="demo"><Icon as={FlaskConical} size={12} />Sample data</span></header>
            <WallPicture key={id} ctx={demo.base} projection={projection} short />
          </section>}
        </div>
        <section className="landing-try" id="features" aria-labelledby="landing-features">
          <h2 id="landing-features">One Tab Instead of Five</h2>
          <Tabs label="Features" value={tab} onChange={setTab} options={[{ value: 'degree', label: 'Degree' }, { value: 'courses', label: 'Courses' }, { value: 'professors', label: 'Professors' }, { value: 'timetable', label: 'Timetable' }]} />
          {tab === 'degree' ? <LandingPreview key={id} demo={demo} onOpen={(p) => sample(p)} />
            : tab === 'courses' ? <LandingSearch key={`${id} search`} demo={demo} onMore={(f) => sample(demo.profile, 'explore', { f: encode(f) })} />
            : tab === 'professors' ? <LandingProfs key={`${id} profs`} demo={demo} /> : <LandingWeeks demo={demo} />}
        </section>
        <section className="landing-schools" id="universities" aria-labelledby="landing-universities">
          <h2 id="landing-universities">Universities</h2>
          <div>{universities.map((u) => <Coverage key={u.id} uni={u} browse={() => browse(u.id)} />)}</div>
        </section>
      </main>
      <footer className="landing-foot">
        <p><strong>Unofficial.</strong> Not affiliated with any university. Check {listed(universities.map((u) => u.links.audit.name))} before you decide.</p>
      </footer>
      {ask && <Modal title={`You already have a ${uni.short} plan`} label="Replace your plan" width={460} onClose={() => setAsk(null)}
        footer={<><button type="button" className="btn primary" onClick={carryOn}>Open my plan</button><button type="button" className="btn danger" onClick={() => { change(() => ask.plan, 'Sample student opened'); open(ask.view, ask.to) }}>Replace it with the sample</button></>}>
        <p>The sample would replace it. You can undo it for a few seconds.</p>
      </Modal>}
    </div>
  )
}

/** Read from the data, so it can never promise more than the app has. */
function Coverage({ uni, browse }: { uni: University; browse: () => void }) {
  const only = uni.degrees.filter((d) => d.listed && uni.programs.some((p) => p.schools.includes(d.id))).map((d) => d.school)
  return <article className="landing-school">
    <h3>{uni.name}</h3>
    <p>{uni.courses.length.toLocaleString('en-CA')} courses, {uni.programs.length} programs</p>
    <Tag tone="good">Degree rules for {listed(uni.degrees.filter((d) => !d.listed).map((d) => d.school))}</Tag>
    <Fold summary={`Courses and times only at ${only.length} more schools`}><p className="soft">{listed(only)}</p><p className="soft">Read from {uni.source}.</p></Fold>
    <button type="button" className="btn" onClick={browse}>Browse {uni.short}<span className="sr"> courses</span></button>
  </article>
}
