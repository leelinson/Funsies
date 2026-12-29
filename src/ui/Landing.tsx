'use client'
import { Moon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { universities } from '../data'
import { encode } from '../domain/discover'
import { project } from '../domain/roadmap'
import type { Profile, University } from '../domain/types'
import { listed } from '../domain/audit'
import { Icon, IconButton, Logo, Modal, Segmented } from './kit'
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
        <nav aria-label="On this page"><a href="#search">Courses</a>{!uni.noSections && <><a href="#professors">Professors</a><a href="#timetable">Timetable</a></>}<a href="#coverage">What is covered</a></nav>
        <IconButton icon={Moon} label="Switch light or dark" onClick={flipTheme} />
        <button type="button" className="btn" onClick={mine && used(profile) ? carryOn : start}>{mine && used(profile) ? 'Continue planning' : 'Start planning'}</button>
      </header>
      <main>
        <div className="landing-hero">
          <div className="landing-lead">
            <h1>Your degree. Without the guesswork.</h1>
            <div>
              <p className="landing-sub">Discover courses, compare professors, understand your degree requirements and build your perfect timetable, all in one place.</p>
              <div className="landing-pick"><span id="landing-where">I study at</span>
                <Segmented label="Your university" value={id} options={universities.map((u) => ({ value: u.id, label: u.name }))} onChange={setId} /></div>
              <div className="row wrap">{main}<button type="button" className="btn big" onClick={() => sample(sampleProfile(uni))}>Explore as a sample student</button></div>
              <p className="small soft">No account and no password. What you enter stays in this browser. <button type="button" className="link" onClick={browse}>Just browse {uni.short} courses</button></p>
            </div>
          </div>
          {projection && <div className="landing-wall"><WallPicture key={id} ctx={demo.base} projection={projection} /><p className="small soft">One degree, from an invented {uni.short} student. Every block is a course, and every gap is a decision Pathway helps with.</p></div>}
        </div>
        <div className="landing-try">
          <h2>Fill a gap, start to finish</h2>
          <p className="landing-hint">Try it here. {uni.noSections ? 'Pick a requirement, add a course for it, and watch the degree change.' : 'Pick a requirement, choose who teaches it, and watch the week and the degree change.'}</p>
          <LandingPreview key={id} demo={demo} onOpen={(p) => sample(p)} />
        </div>
        <Tabs uni={uni} />
        <LandingSearch key={`${id} search`} demo={demo} onMore={(f) => sample(demo.profile, 'explore', { f: encode(f) })} />
        <LandingProfs key={`${id} profs`} demo={demo} />
        <LandingWeeks demo={demo} />
        <Coverage uni={uni} other={universities.find((u) => u !== uni)!} onSwitch={setId} />
        <section className="landing-end" aria-labelledby="landing-end">
          <div><h2 id="landing-end">Start with one requirement</h2>
            <p>Choose your degree, paste the courses you have taken, and see what is left. It takes a few minutes, and you can skip any step.</p></div>
          <div className="row wrap">{main}<button type="button" className="btn big" onClick={() => sample(demo.profile)}>Open the plan you built above</button></div>
        </section>
      </main>
      <footer className="landing-foot">
        <p><strong>Pathway is unofficial.</strong> Courses and rules come from {listed(universities.map((u) => u.source))}. They can be wrong or out of date, so check {listed(universities.map((u) => u.links.audit.name))} before you decide.</p>
        <p>Pathway is not affiliated with, endorsed by or connected to either university. It never registers you in anything: that still happens in {universities.map((u) => `${u.registrar.name} at ${u.short}`).join(' and ')}.</p>
      </footer>
      {ask && <Modal title={`You already have a ${uni.short} plan`} label="Replace your plan" width={460} onClose={() => setAsk(null)}
        footer={<><button type="button" className="btn primary" onClick={carryOn}>Open my plan</button><button type="button" className="btn danger" onClick={() => { change(() => ask.plan, 'Sample student opened'); open(ask.view, ask.to) }}>Replace it with the sample</button></>}>
        <p>Opening the sample student would replace the degree, courses and timetables you entered for {uni.name} in this browser. You can undo it for a few seconds afterwards.</p>
      </Modal>}
    </div>
  )
}

/** The errand today, and the one place it happens here. Registration stays where it is. */
function Tabs({ uni }: { uni: University }) {
  const { audit, catalogue, sections } = uni.links
  const rows: [string, string, string][] = [
    ['What do I still need?', audit.name, 'Each requirement in plain words, with the courses that settle it'],
    ['Am I allowed to take it?', catalogue.name, 'Checked against the courses you have taken'],
    ['When does it run?', sections.name, uni.noSections ? `Usual terms, and the class times you copy in from ${uni.registrar.name}` : 'Every section, marked fits or conflict against your week'],
    ...(uni.noSections ? [] : [['Who is teaching, and how hard is it?', 'Rate My Professors', 'A link to each professor there, beside the section you are choosing'] as [string, string, string]]),
    ['Does it all work together?', 'A spreadsheet, or your head', uni.noSections ? 'Your degree and every later term update as you choose' : 'Your week and your degree update as you choose'],
    ['How do I enrol?', uni.registrar.name, `Still ${uni.registrar.name}. You leave here with the exact ${uni.noSections ? 'course' : 'section'} codes`],
  ]
  return (
    <section className="landing-part landing-tabs" aria-labelledby="landing-tabs">
      <header><h2 id="landing-tabs">One decision used to take six tabs</h2>
        <p>Every question about a course at {uni.short} lives somewhere else. Pathway answers them in the order you ask them.</p></header>
      <table>
        <thead><tr><th scope="col">You want to know</th><th scope="col">Today you open</th><th scope="col">In Pathway</th></tr></thead>
        <tbody>{rows.map(([q, now, here]) => <tr key={q}><th scope="row">{q}</th><td className="soft"><span className="landing-only">Today: </span>{now}</td><td>{here}</td></tr>)}</tbody>
      </table>
    </section>
  )
}

/** Read from the data, so it can never promise more than the app has. */
function Coverage({ uni, other, onSwitch }: { uni: University; other: University; onSwitch: (id: University['id']) => void }) {
  const full = uni.sections.find((s) => s.to && s.to > uni.terms.find((t) => t.id === s.term)!.end)?.course
  const held = uni.courses.find((c) => c.reserved)
  const areas = uni.degrees.flatMap((d) => d.requirements.filter((r) => r.kind === 'spread').slice(0, 1).map((r) => ({ school: d.school, r }))).filter((x, i, all) => all.findIndex((y) => y.r.text === x.r.text) === i)
  const share = uni.degrees.find((d) => d.shareLimit)
  const facts: [string, string][] = [
    ['Credits', uni.id === 'uoft'
      ? `Half and full credits, with ${uni.load.usual} in a usual term. Full-year courses${full ? `, such as ${full},` : ''} hold their place in both terms.`
      : `Mostly four-credit courses, with ${uni.load.usual} in a usual term and room for shorter ones. January and summer terms are planned apart.`],
    ['Programs', uni.degrees.map((d) => `${d.school}: ${d.combinations.map((c) => c.label.toLowerCase()).join(', or ')}.`).join(' ')],
    [uni.id === 'uoft' ? 'Breadth' : 'Core', areas.map(({ school, r }) => `${areas.length > 1 ? `${school}: ` : ''}${r.text}`).join(' ')],
    ...(share ? [['Counting twice', share.shareLimit!.text] as [string, string]] : []),
    ...(held ? [['Other schools', held.reserved!.text] as [string, string]] : []),
  ]
  return (
    <section className="landing-part" id="coverage" aria-labelledby="landing-cover">
      <header><h2 id="landing-cover">Built around how {uni.short} works</h2>
        <p>The two universities do not share rules, so they do not share a template here. The rules below were read from {uni.source}.</p>
        <button type="button" className="link" onClick={() => onSwitch(other.id)}>Show {other.short} instead</button></header>
      <div>
        <dl className="landing-rules">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          <div><dt>Schools you can plan</dt><dd>{listed(uni.degrees.map((d) => d.school))}, with {uni.programs.length} programs and {uni.courses.length.toLocaleString('en-CA')} courses.</dd></div>
          <div><dt>Not covered yet</dt><dd className="soft">{listed(uni.unsupported)}. Pathway says so instead of applying the wrong rules.</dd></div>
        </dl>
      </div>
    </section>
  )
}
