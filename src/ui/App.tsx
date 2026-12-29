'use client'
import { ArrowLeftRight, Bookmark, CalendarDays, Check, ChevronDown, ChevronsUpDown, Compass, Ellipsis, GraduationCap, House, Keyboard, LogOut, Moon, PanelLeftClose, PanelLeftOpen, Search, Settings, User } from 'lucide-react'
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
import { Empty, Icon, IconButton, Kbd, Logo, Menu, Modal, useSetting } from './kit'
import { Landing } from './Landing'
import { Login } from './Login'
import { Overview } from './Overview'
import { Palette, SCREENS } from './Palette'
import { ProfPanel } from './ProfPanel'
import { Professors } from './Professors'
import { Saved } from './Saved'
import { Setup } from './Setup'
import { StoreProvider, credits, courseOf, hue, useStore, useUni, type Toast, type View } from './store'
import { Timetable } from './Timetable'
import { nice } from './TimetableFacts'

const PAGES: Record<Exclude<View, 'home'>, () => ReactNode> = {
  overview: Overview, degree: Degree, explore: Explore, timetable: Timetable, professors: Professors, saved: Saved, setup: Setup,
}
const title = (view: View) => SCREENS.find((s) => s.view === view)?.label ?? 'Settings'

export default function App() {
  // The plan lives in this browser, so the workspace renders only on the client.
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  if (!ready) return <main className="boot"><h1 className="brand"><Logo size={28} />Pathway</h1><div className="skeleton" role="status" aria-label="Loading your workspace" /></main>
  return <StoreProvider><Root /></StoreProvider>
}

function Root() {
  const { user, uni, route, toast, dismiss, scroll } = useStore()
  const [theme, setTheme] = useSetting('theme', 'auto')
  // A page showing this one may set data-theme at any time, so the student's own choice has its own attribute, which wins over it in app.css.
  useEffect(() => { if (theme === 'auto') delete document.documentElement.dataset.look; else document.documentElement.dataset.look = theme }, [theme])
  const flip = () => {
    const shown = getComputedStyle(document.documentElement).colorScheme
    setTheme(shown === 'dark' || (shown !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches) ? 'light' : 'dark')
  }
  useEffect(() => { if (uni) document.documentElement.dataset.uni = uni.id }, [uni])
  const view = useRef(route.view)
  useLayoutEffect(() => {
    // Another screen opens where it was left, and so does Back. A tab inside one starts at its top, except where the tabs sit below something.
    window.scrollTo(0, view.current === route.view ? 0 : scroll.current)
    view.current = route.view
  }, [route.view, route.view === 'overview' ? '' : route.tab, scroll])
  return <>
    {route.view !== 'home' && !user ? <Login /> : uni && route.view !== 'home' ? <Shell flip={flip} /> : <Landing flipTheme={flip} />}
    {toast && <ToastBar key={toast.id} toast={toast} dismiss={dismiss} />}
  </>
}

function Shell({ flip }: { flip: () => void }) {
  const s = useUni()
  const { user, logout, uni, profile, term, degree, route, open, visit, change, enter, palette, setPalette, saveFailed } = s
  const [side, setSide] = useSetting('side', 'wide')
  const narrow = side === 'narrow'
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
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [keys, open, setPalette])

  const Page = PAGES[route.view as Exclude<View, 'home'>]
  // The first setup hides everything that isn't about finishing it.
  const guided = route.view === 'setup' && !!route.tab
  const [kind, list] = route.compare?.split(':') ?? []
  const more = <>
    <h3>University</h3>
    {universities.map((u) => <button key={u.id} type="button" aria-checked={u.id === uni.id} role="menuitemradio" onClick={() => { enter(u.id); open('overview') }}><Icon as={u.id === uni.id ? GraduationCap : ArrowLeftRight} /><span className="grow">{u.name}</span></button>)}
    <hr /><button type="button" onClick={() => open('setup')}><Icon as={Settings} />Your details</button>
    <button type="button" onClick={() => open('home')}><Icon as={House} />About Pathway</button>
    <hr /><p className="small soft clip who">{user}</p><button type="button" onClick={logout}><Icon as={LogOut} />Log out</button>
  </>
  const planned = profile.plan.filter((p) => p.term === term.id)
  return (
    <div className={`shell${guided ? ' guided' : ''}${narrow ? ' narrow' : ''}`}>
      <a className="skip btn" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus() }}>Skip to content</a>
      <aside className="side">
        <button type="button" className="brand" aria-label="Pathway, overview" onClick={() => open('overview')}><Logo size={22} /><span>Pathway</span></button>
        <Menu className="side-school" trigger={<><b className="crest">{uni.short}</b> <span className="side-word">{degree?.school ?? uni.name}{uni.id === 'purdue' && <small className="soft">{uni.city}</small>}</span><span className="sr">. Switch university and settings</span><Icon as={ChevronsUpDown} size={14} /></>}>{more}
          <button type="button" onClick={() => setHelp(true)}><Icon as={Keyboard} />Keyboard shortcuts</button></Menu>
        <nav aria-label="Main">{[...SCREENS, { view: 'setup' as const, label: 'Settings', icon: Settings }].map((x) => <button key={x.view} type="button" title={x.label} aria-current={route.view === x.view ? 'page' : undefined} onClick={() => visit(x.view)}>
          <Icon as={x.icon} size={18} /><span className="side-word">{x.label}</span>{x.view === 'saved' && profile.saved.length > 0 && <span className="count side-word" aria-hidden="true">{profile.saved.length}</span>}</button>)}</nav>
        <button type="button" className="side-fold" aria-expanded={!narrow} onClick={() => setSide(narrow ? 'wide' : 'narrow')}><Icon as={narrow ? PanelLeftOpen : PanelLeftClose} size={18} /><span className="side-word">{narrow ? 'Expand sidebar' : 'Collapse'}<span className="sr">{narrow ? '' : ' sidebar'}</span></span></button>
      </aside>
      <div className="side-by">
      <header className="top">
        <button type="button" className="brand" aria-label="Pathway, overview" onClick={() => open('overview')}><Logo size={22} /><span>Pathway</span></button>
        <button type="button" className="finder" aria-keyshortcuts="Control+K Meta+K" onClick={() => setPalette(true)}><Icon as={Search} size={18} /><span className="sr">Search anything</span><span className="word" aria-hidden="true">Search courses, professors, requirements</span><kbd aria-hidden="true">Ctrl K</kbd></button>
        <IconButton icon={Moon} size={18} label="Switch light or dark" onClick={flip} />
        <Menu className="btn term-pick" label={`Planning ${term.name}. Change term`} trigger={<>{term.name}{planned.length > 0 && <span className="dots" aria-hidden="true">{planned.map((p) => <i key={p.code} className={`dot ${hue(profile, p.code)}`} />)}</span>}<Icon as={ChevronDown} size={14} /></>}>
          <TermPlan />
          <hr /><h3>Plan Another Term</h3>
          {openTerms(uni).map((t) => <button key={t.id} type="button" role="menuitemradio" aria-checked={t.id === term.id} onClick={() => change((p) => ({ ...p, term: t.id }))}><span className="grow">{t.name}</span>{t.id === term.id && <Icon as={Check} />}</button>)}
          <button type="button" onClick={() => open('degree', { tab: 'roadmap' })}>Later terms, in the roadmap</button>
        </Menu>
      </header>
      {saveFailed && <p className="note warn" role="alert" style={{ borderRadius: 0 }}>Your browser blocked saving, so changes last only until you close this page.</p>}
      <main id="main" className="main" ref={main} tabIndex={-1}><Guard key={route.view}><Page /></Guard></main>
      <footer className="foot"><p>Unofficial. Data read {nice(uni.dataAsOf)}. Check <a href={uni.links.catalogue.url} target="_blank" rel="noreferrer">{uni.links.catalogue.name}<span className="sr"> (opens in a new tab)</span></a></p></footer>
      <nav className="dock" aria-label="Main">
        {([['overview', 'Overview', House], ['degree', 'Degree', GraduationCap], ['explore', 'Explore', Compass], ['timetable', 'Timetable', CalendarDays]] as const).map(([v, label, icon]) => (
          <button key={v} type="button" aria-current={route.view === v ? 'page' : undefined} onClick={() => visit(v)}><Icon as={icon} size={20} />{label}</button>
        ))}
        <Menu className="" trigger={<><Icon as={Ellipsis} size={20} />More</>}>
          <button type="button" onClick={() => visit('professors')}><Icon as={User} />Professors</button><button type="button" onClick={() => visit('saved')}><Icon as={Bookmark} />Saved</button><hr />{more}
        </Menu>
      </nav>
      </div>
      {route.prof ? <ProfPanel key={route.prof} id={route.prof} /> : route.course && <CoursePanel key={route.course} code={route.course} />}
      {kind === 'courses' && <CompareCourses codes={list.split(',')} />}
      {kind === 'profs' && <CompareProfs ids={list.split(',')} />}
      {palette && <Palette flipTheme={flip} />}
      {help && <Modal title="Keyboard Shortcuts" label="Keyboard shortcuts" width={440} onClose={() => setHelp(false)}>
        <dl className="shortcuts">
          {[['Search everything', ['Ctrl', 'K']], ['Search everything', ['/']], ...SCREENS.map((x) => [x.label, ['G', x.key]]), ['Close a panel', ['Esc']], ['This list', ['?']]].map(([label, k], i) => (
            <div key={i} className="between"><dt>{label as string}</dt><dd className="row" style={{ gap: 4 }}>{(k as string[]).map((x) => <Kbd key={x}>{x}</Kbd>)}</dd></div>
          ))}
        </dl>
        <label className="check"><input type="checkbox" checked={keys === 'on'} onChange={(e) => setKeys(e.target.checked ? 'on' : 'off')} />Use single-key shortcuts</label>
      </Modal>}
    </div>
  )
}

/** The term being planned, one tap away on every screen. */
function TermPlan() {
  const { uni, profile, term, ctx, go, open } = useUni()
  const list = profile.plan.filter((p) => p.term === term.id)
  const all = running(uni, profile, term.id)
  const total = list.reduce((t, p) => t + (courseOf(uni, p.code)?.credits ?? 0), 0)
  return <section className="term-plan" aria-label={`Planned for ${term.name}`}>
    <h3>{list.length ? `${credits(uni, total)} Planned for ${term.name}` : `Nothing Planned for ${term.name} Yet`}</h3>
    {list.map((p) => {
      const own = all.filter((s) => s.course === p.code)
      const clash = own.some((s) => clashes(check(ctx, s, all.filter((x) => x.course !== p.code))))
      return <button key={p.code} type="button" onClick={() => go({ course: p.code, prof: undefined })}>
        <i className={`dot ${hue(profile, p.code)}`} aria-hidden="true" /><span className="clip">{p.code}</span>
        {clash ? <span className="count bad">Conflict</span> : !own.length && <span className="count">No times</span>}
      </button>
    })}
    {!list.length && <button type="button" onClick={() => open('explore')}>Add your first course</button>}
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
