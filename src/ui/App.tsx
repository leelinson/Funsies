'use client'
import { ArrowLeftRight, Bookmark, CalendarDays, ChevronsUpDown, Compass, Ellipsis, GraduationCap, House, Info, Keyboard, Moon, PanelLeft, Search, Settings, Sun, User } from 'lucide-react'
import { Component, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { universities } from '../data'
import { openTerms } from '../domain/roadmap'
import { check, clashes, running } from '../domain/timetable'
import { CompareCourses } from './CompareCourses'
import { CompareProfs } from './CompareProfs'
import { CoursePanel } from './CoursePanel'
import { Degree } from './Degree'
import { Explore } from './Explore'
import { Empty, Icon, IconButton, Kbd, Logo, Menu, Modal } from './kit'
import { Landing } from './Landing'
import { Overview } from './Overview'
import { Palette, SCREENS } from './Palette'
import { ProfPanel } from './ProfPanel'
import { Professors } from './Professors'
import { ReviewForm } from './ReviewForm'
import { Saved } from './Saved'
import { Setup } from './Setup'
import { StoreProvider, credits, courseOf, hue, useStore, useUni, type Toast, type View } from './store'
import { Timetable } from './Timetable'
import { nice } from './TimetableFacts'

const PAGES: Record<Exclude<View, 'home'>, () => ReactNode> = {
  overview: Overview, degree: Degree, explore: Explore, timetable: Timetable, professors: Professors, saved: Saved, setup: Setup,
}
const title = (view: View) => SCREENS.find((s) => s.view === view)?.label ?? 'Settings'

/** One look for the sidebar and one theme per browser. Private browsing may refuse storage. */
function useSetting(key: string, or: string) {
  const [value, set] = useState(() => { try { return localStorage.getItem(`pathway:${key}`) ?? or } catch { return or } })
  return [value, (v: string) => { set(v); try { localStorage.setItem(`pathway:${key}`, v) } catch { /* lasts for this visit */ } }] as const
}

export default function App() {
  // The plan lives in this browser, so the workspace renders only on the client.
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  if (!ready) return <main className="boot"><h1 className="brand"><Logo size={28} />Pathway</h1><div className="skeleton" role="status" aria-label="Loading your workspace" /></main>
  return <StoreProvider><Root /></StoreProvider>
}

function Root() {
  const { uni, route, toast, dismiss } = useStore()
  const [theme, setTheme] = useSetting('theme', 'auto')
  useEffect(() => { if (theme === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme }, [theme])
  const flip = () => setTheme(theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'light' : 'dark') : theme === 'dark' ? 'light' : 'dark')
  useEffect(() => { window.scrollTo(0, 0) }, [route.view, route.tab])
  return <>
    {uni && route.view !== 'home' ? <Shell flip={flip} /> : <Landing flipTheme={flip} />}
    {toast && <ToastBar key={toast.id} toast={toast} dismiss={dismiss} />}
  </>
}

function Shell({ flip }: { flip: () => void }) {
  const s = useUni()
  const { uni, profile, term, route, go, open, change, enter, palette, setPalette, saveFailed } = s
  const [slim, setSlim] = useSetting('sidebar', 'wide')
  const [keys, setKeys] = useSetting('keys', 'on')
  const [help, setHelp] = useState(false)
  const main = useRef<HTMLElement>(null)
  const first = useRef(true)
  useEffect(() => {
    document.title = `${title(route.view)} | Pathway`
    // Move screen reader and keyboard users to the new screen, but not on the first load.
    if (first.current) first.current = false
    else main.current?.focus({ preventScroll: true })
  }, [route.view])
  useEffect(() => {
    let went = 0
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); return setPalette(true) }
      if (keys === 'off' || e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).closest?.('input, textarea, select') || document.querySelector('dialog[open]')) return
      const to = SCREENS.find((x) => x.key.toLowerCase() === e.key.toLowerCase())
      if (Date.now() - went < 1200 && to) { went = 0; e.preventDefault(); return open(to.view) }
      went = e.key === 'g' ? Date.now() : 0
      if (e.key === '/') { e.preventDefault(); setPalette(true) }
      if (e.key === '?') setHelp(true)
      if (e.key === '[') setSlim(slim === 'slim' ? 'wide' : 'slim')
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [keys, open, setPalette, setSlim, slim])

  const Page = PAGES[route.view as Exclude<View, 'home'>]
  // The first setup hides everything that isn't about finishing it.
  const guided = route.view === 'setup' && !!route.tab
  const [kind, list] = route.compare?.split(':') ?? []
  const link = (view: View, label: string, icon: typeof House, count?: number) => (
    <button key={view} type="button" className="side-link" aria-current={route.view === view ? 'page' : undefined} aria-label={slim === 'slim' ? label : undefined} title={slim === 'slim' ? label : undefined} onClick={() => open(view)}>
      <Icon as={icon} /><span>{label}</span>{!!count && <span className="count">{count}</span>}
    </button>
  )
  const about = `Courses and rules come from ${uni.source}, read on ${nice(uni.dataAsOf)}. They can be wrong or out of date, so check the official pages. Pathway is not affiliated with ${uni.name}.`
  const more = <>
    <h3>University</h3>
    {universities.map((u) => <button key={u.id} type="button" aria-checked={u.id === uni.id} role="menuitemradio" onClick={() => { enter(u.id); open('overview') }}><Icon as={u.id === uni.id ? GraduationCap : ArrowLeftRight} />{u.name}</button>)}
    <hr /><button type="button" onClick={() => open('setup')}><Icon as={Settings} />Your details</button>
    <button type="button" onClick={() => open('home')}><Icon as={House} />About Pathway</button>
  </>
  const theme = <button type="button" onClick={flip}><Icon as={Moon} />Switch light or dark</button>
  return (
    <div className={`shell${slim === 'slim' ? ' slim' : ''}${guided ? ' guided' : ''}`}>
      <a className="skip btn" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus() }}>Skip to content</a>
      <aside className="side">
        <div className="side-top"><button type="button" className="brand" onClick={() => open('overview')}><Logo /><span>Pathway</span></button>
          <IconButton icon={PanelLeft} label={slim === 'slim' ? 'Widen sidebar' : 'Narrow sidebar'} keys="[" onClick={() => setSlim(slim === 'slim' ? 'wide' : 'slim')} /></div>
        <Menu className="uni-switch" trigger={<><b className="crest" aria-hidden="true">{uni.short === 'NYU' ? 'NYU' : 'UT'}</b><span><span className="strong clip">{uni.short}<span className="sr">, switch university</span></span><small className="clip">{s.programs[0]?.name ?? s.degree?.name ?? 'Add your program'}</small></span><Icon as={ChevronsUpDown} size={14} /></>}>{more}</Menu>
        <nav aria-label="Main">{SCREENS.map((x) => link(x.view, x.label, x.icon, x.view === 'saved' ? profile.saved.length : 0))}</nav>
        <TermPlan />
        <div className="side-foot">{link('setup', 'Settings', Settings)}
          <button type="button" className="side-link" onClick={() => setHelp(true)} aria-label={slim === 'slim' ? 'Keyboard shortcuts' : undefined}><Icon as={Keyboard} /><span>Shortcuts</span></button></div>
      </aside>
      <div>
        <header className="appbar">
          <button type="button" className="brand" aria-label="Pathway, overview" onClick={() => open('overview')}><Logo /><span>Pathway</span></button>
          <span className="title">{title(route.view)}</span>
          <button type="button" className="finder" aria-keyshortcuts="Control+K Meta+K" onClick={() => setPalette(true)}><Icon as={Search} /><span>Search anything</span><kbd aria-hidden="true">Ctrl K</kbd></button>
          <Menu className="btn" label={`Planning ${term.name}. Change term`} trigger={<><Icon as={CalendarDays} />{term.name}</>}>
            <h3>Term you are planning</h3>
            {openTerms(uni).map((t) => <button key={t.id} type="button" role="menuitemradio" aria-checked={t.id === term.id} onClick={() => change((p) => ({ ...p, term: t.id }))}>{t.name}</button>)}
            <hr /><button type="button" onClick={() => open('degree', { tab: 'roadmap' })}>Plan later terms in the roadmap</button>
          </Menu>
          <span className="only-wide"><Menu className="demo" label="About this data" trigger={<><Icon as={Info} size={12} />Unofficial</>}>
            <p className="small" style={{ padding: 9, width: 280 }}>{about}</p>
            <a href={uni.links.catalogue.url} target="_blank" rel="noreferrer">Official {uni.links.catalogue.name}</a>
          </Menu></span>
          <span className="only-wide"><IconButton icon={Sun} label="Switch light or dark" onClick={flip} /></span>
        </header>
        {saveFailed && <p className="note warn" role="alert" style={{ borderRadius: 0 }}>Your browser blocked saving, so changes last only until you close this page.</p>}
        <main id="main" className="main" ref={main} tabIndex={-1}><Guard key={route.view}><Page /></Guard></main>
      </div>
      <nav className="dock" aria-label="Main">
        {([['overview', 'Overview', House], ['degree', 'Degree', GraduationCap], ['explore', 'Explore', Compass], ['timetable', 'Timetable', CalendarDays]] as const).map(([v, label, icon]) => (
          <button key={v} type="button" aria-current={route.view === v ? 'page' : undefined} onClick={() => open(v)}><Icon as={icon} size={20} />{label}</button>
        ))}
        <Menu className="" trigger={<><Icon as={Ellipsis} size={20} />More</>}>
          <button type="button" onClick={() => open('professors')}><Icon as={User} />Professors</button><button type="button" onClick={() => open('saved')}><Icon as={Bookmark} />Saved</button><hr />{more}{theme}
          <p className="small soft" style={{ padding: 9 }}>{about}</p>
        </Menu>
      </nav>
      {route.prof ? <ProfPanel key={route.prof} id={route.prof} /> : route.course && <CoursePanel key={route.course} code={route.course} />}
      {kind === 'courses' && <CompareCourses codes={list.split(',')} />}
      {kind === 'profs' && <CompareProfs ids={list.split(',')} />}
      {route.review && <ReviewForm id={route.review} />}
      {palette && <Palette flipTheme={flip} />}
      {help && <Modal title="Keyboard shortcuts" label="Keyboard shortcuts" width={440} onClose={() => setHelp(false)}>
        <dl className="shortcuts">
          {[['Search everything', ['Ctrl', 'K']], ['Search everything', ['/']], ...SCREENS.map((x) => [x.label, ['G', x.key]]), ['Narrow or widen the sidebar', ['[']], ['Close a panel', ['Esc']], ['This list', ['?']]].map(([label, k], i) => (
            <div key={i} className="between"><dt>{label as string}</dt><dd className="row" style={{ gap: 4 }}>{(k as string[]).map((x) => <Kbd key={x}>{x}</Kbd>)}</dd></div>
          ))}
        </dl>
        <label className="check"><input type="checkbox" checked={keys === 'on'} onChange={(e) => setKeys(e.target.checked ? 'on' : 'off')} />Use single-key shortcuts</label>
      </Modal>}
    </div>
  )
}

/** The term being planned stays in view on every screen, so adding a course always shows where it went. */
function TermPlan() {
  const { uni, profile, term, ctx, go, open } = useUni()
  const list = profile.plan.filter((p) => p.term === term.id)
  const all = running(uni, profile, term.id)
  const total = list.reduce((t, p) => t + (courseOf(uni, p.code)?.credits ?? 0), 0)
  return <section className="side-plan" aria-label={`Planned for ${term.name}`}>
    <header><h2>{term.name}</h2><span className="nums">{credits(uni, total)}</span></header>
    {list.map((p) => {
      const own = all.filter((s) => s.course === p.code)
      const clash = own.some((s) => clashes(check(ctx, s, all.filter((x) => x.course !== p.code))))
      return <button key={p.code} type="button" className="side-link" onClick={() => go({ course: p.code, prof: undefined })}>
        <i className={`dot ${hue(profile, p.code)}`} aria-hidden="true" /><span className="clip">{p.code}</span>
        {clash ? <span className="count" style={{ color: 'var(--bad)' }}>Conflict</span> : !own.length && <span className="count">No times</span>}
      </button>
    })}
    {!list.length && <button type="button" className="side-link" onClick={() => open('explore')}><span className="link">Add your first course</span></button>}
  </section>
}

/** Moves into an open dialog, because everything outside a modal dialog can't be clicked. */
function ToastBar({ toast, dismiss }: { toast: Toast; dismiss: () => void }) {
  const [home, setHome] = useState<Element | null>(null)
  const hold = useRef(false)
  useLayoutEffect(() => {
    const find = () => setHome([...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body)
    find()
    const watch = new MutationObserver(find)
    watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] })
    const timer = setInterval(() => { if (!hold.current) dismiss() }, toast.undo ? 9000 : 5000)
    return () => { watch.disconnect(); clearInterval(timer) }
  }, [toast, dismiss])
  return home && createPortal(
    <div className="toast" role="status" onMouseEnter={() => { hold.current = true }} onMouseLeave={() => { hold.current = false }} onFocus={() => { hold.current = true }} onBlur={() => { hold.current = false }}>
      <span>{toast.text}{toast.detail && <small>{toast.detail}</small>}</span>
      {toast.undo && <button type="button" onClick={toast.undo}>Undo</button>}
    </div>, home)
}

/** A broken screen must not take the plan or the navigation with it. */
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  render() {
    return this.state.failed
      ? <div className="page"><Empty title="This screen hit a problem"><p>Your plan is safe in this browser. Reload to try again, or open another screen.</p><button type="button" className="btn" onClick={() => location.reload()}>Reload</button></Empty></div>
      : this.props.children
  }
}
