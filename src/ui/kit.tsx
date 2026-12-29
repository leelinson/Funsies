'use client'
import { Check as CheckIcon, ChevronRight, Circle, CircleCheck, CircleDashed, CircleHelp, CircleX, Info, TriangleAlert, X, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Line, Status } from '../domain/audit'
import type { Check, Eligibility } from '../domain/rules'
import { clashes, clock, type Fit } from '../domain/timetable'
import type { Block, Day, Profile, Section, University } from '../domain/types'
import { hue, num } from './store'

/** Lucide icons at one size and weight. Decorative: always sits beside words or inside a labelled button. */
export const Icon = ({ as: As, size = 16 }: { as: LucideIcon; size?: number }) => (
  <As className="icon" size={size} strokeWidth={1.75} aria-hidden="true" />
)
export const Logo = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
    <rect y="13" width="6" height="7" rx="1.5" fill="#ffa8c5" /><rect x="7" y="7" width="6" height="13" rx="1.5" fill="#f3cd5a" /><rect x="14" width="6" height="20" rx="1.5" fill="var(--accent)" />
  </svg>
)

export type Tone = 'good' | 'warn' | 'bad' | 'info' | 'none'
const TONE: Record<Tone, LucideIcon> = { good: CircleCheck, warn: TriangleAlert, bad: CircleX, info: Info, none: Circle }
export const Tag = ({ tone = 'none', icon, children }: { tone?: Tone; icon?: LucideIcon; children: ReactNode }) => (
  <span className={`tag ${tone}`}><Icon as={icon ?? TONE[tone]} size={14} />{children}</span>
)
export const Note = ({ tone = 'info', icon, children }: { tone?: Tone; icon?: LucideIcon; children: ReactNode }) => (
  <div className={`note ${tone}`}><Icon as={icon ?? TONE[tone]} /><div className="grow">{children}</div></div>
)
const FIT: Record<Eligibility['status'], [Tone, LucideIcon]> = {
  eligible: ['good', CircleCheck], taken: ['none', CheckIcon], conditional: ['warn', CircleDashed], unknown: ['warn', CircleHelp], blocked: ['bad', CircleX],
}
export const FitTag = ({ fit }: { fit: Eligibility }) => <Tag tone={FIT[fit.status][0]} icon={FIT[fit.status][1]}>{fit.label}</Tag>
/** Whether one section works with the rest of the week. */
export const SectionFit = ({ fit }: { fit: Fit }) => clashes(fit) ? <Tag tone="bad">Conflict</Tag> : fit.unknown ? <Tag tone="warn">Time not set</Tag> : fit.tight.length ? <Tag tone="warn">Rushed walk</Tag> : <Tag tone="good">Fits</Tag>
const STATUS: Record<Status, [Tone, LucideIcon]> = {
  completed: ['good', CircleCheck], 'in progress': ['info', CircleDashed], planned: ['info', CircleDashed], outstanding: ['none', Circle], 'needs verification': ['warn', CircleHelp],
}
export const StatusTag = ({ status }: { status: Status }) => (
  <Tag tone={STATUS[status][0]} icon={STATUS[status][1]}>{status[0].toUpperCase() + status.slice(1)}</Tag>
)
const TRUTH: Record<Check['truth'], [Tone, LucideIcon, string]> = {
  met: ['good', CircleCheck, 'met'], conditional: ['warn', CircleDashed, 'not finished yet'], unknown: ['warn', CircleHelp, 'unknown'], unmet: ['bad', CircleX, 'not met'],
}
export const CheckList = ({ check }: { check: Check }) => (
  <ul className="checks"><li>
    <Tag tone={TRUTH[check.truth][0]} icon={TRUTH[check.truth][1]}>{check.text}<span className="sr"> ({TRUTH[check.truth][2]})</span></Tag>
    {check.parts?.map((p, i) => <CheckList key={i} check={p} />)}
  </li></ul>
)

/** Earned, in progress and planned stay apart. Pair with words; the bar is decorative. */
export const Meter = ({ line, unit }: { line: Pick<Line, 'need' | 'done' | 'now' | 'planned'>; /** One course's worth, to draw a short amount as blocks. */ unit?: number }) => {
  const total = Math.max(line.need, line.done + line.now + line.planned) || 1
  const count = unit ? Math.ceil(line.need / unit) : 99
  if (count <= 8) return <div className="units" aria-hidden="true">{Array.from({ length: count }, (_, i) => {
    const part = (n: number) => Math.max(0, Math.min(1, n / unit! - i))
    const had = part(line.done + line.now)
    return <i key={i} className={had ? undefined : 'p'} style={{ '--to': `${(had || part(line.done + line.now + line.planned)) * 100}%` } as React.CSSProperties} />
  })}</div>
  return <div className="meter" aria-hidden="true">
    {([['d', line.done], ['n', line.now], ['p', line.planned]] as const).map(([c, v]) => v > 0 && <i key={c} className={c} style={{ width: `${(v / total) * 100}%` }} />)}
  </div>
}
export const MeterKey = ({ uni, line, unit = 'credits' }: { uni: University; line: Pick<Line, 'done' | 'now' | 'planned'>; unit?: string }) => {
  const show = (n: number) => (unit === 'credits' ? num(uni, n) : String(n))
  return <p className="key meter-key">
    {([['d', 'Earned', line.done], ['n', 'In progress', line.now], ['p', 'Planned', line.planned]] as const).map(([c, label, v]) => (
      <span key={c}><span className="meter" style={{ width: 14 }} aria-hidden="true"><i className={c} style={{ width: '100%' }} /></span>{label} <b>{show(v)}</b></span>
    ))}
  </p>
}

/** A week at a glance. Decorative, so say the same thing in words beside it. `ghost` is what is being considered. */
/** Three times of day beside a small week, so its blocks can be read. */
export const Hours = ({ from, to }: { from: number; to: number }) => <div className="hours">{[0, 1, 2].map((i) => from + Math.round(((to - from) * i) / 120) * 60).map((h) => <span key={h}>{clock(h).replace(':00', '')}</span>)}</div>

export function MiniWeek({ profile, sections, ghost = [], blocks = [], bad = [], tall }: {
  profile: Profile; sections: Section[]; ghost?: Section[]; blocks?: Block[]; bad?: string[]; tall?: number
}) {
  const all = [...sections, ...ghost]
  const times = all.flatMap((s) => (Array.isArray(s.meetings) ? s.meetings : []))
  const from = Math.min(540, ...times.map((m) => m.start))
  const to = Math.max(1080, ...times.map((m) => m.end))
  const box = (a: number, b: number) => ({ top: `${((Math.max(a, from) - from) / (to - from)) * 100}%`, height: `${((Math.min(b, to) - Math.max(a, from)) / (to - from)) * 100}%` })
  return <div className="mini-week" aria-hidden="true" style={{ '--tall': tall ? `${tall}px` : undefined } as React.CSSProperties}>
    <Hours from={from} to={to} />
    {([1, 2, 3, 4, 5] as Day[]).map((day) => <div key={day}>
      <h4>{'MTWTF'[day - 1]}</h4>
      <div className="lane">
        {blocks.filter((b) => b.days.includes(day) && b.end > from && b.start < to).map((b) => <i key={b.id} className="busy" style={box(b.start, b.end)} />)}
        {all.flatMap((s) => (Array.isArray(s.meetings) ? s.meetings : []).filter((m) => m.day === day).map((m) => (
          <i key={`${s.id}${m.start}`} className={`${hue(profile, s.course)}${ghost.includes(s) ? ' ghost' : ''}${bad.includes(s.id) ? ' bad' : ''}`} style={box(m.start, m.end)} />
        )))}
      </div>
    </div>)}
  </div>
}

/** One choice out of a few. */
export const Segmented = <T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void }) => (
  <div className="seg" role="group" aria-label={label}>
    {options.map((o) => <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>)}
  </div>
)
/** How many wait behind a tab. */
export const Count = ({ n }: { n: number }) => (n ? <span className="count">{n}</span> : null)
/** Switches views inside a screen. */
export const Tabs = <T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void }) => (
  <nav className="tabs" aria-label={label}>
    {options.map((o) => <button key={o.value} type="button" aria-current={o.value === value ? 'page' : undefined} onClick={() => onChange(o.value)}>{o.label}</button>)}
  </nav>
)
export const Fold = ({ summary, open, children }: { summary: ReactNode; open?: boolean; children: ReactNode }) => (
  <details className="fold" open={open}><summary><span className="chev"><Icon as={ChevronRight} size={14} /></span>{summary}</summary>{children}</details>
)
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => <div className="empty"><h2>{title}</h2>{children}</div>
export const Kbd = ({ children }: { children: ReactNode }) => <kbd>{children}</kbd>

/** A choice about the app itself, one per browser. Private browsing may refuse storage. */
export function useSetting(key: string, or: string) {
  const [value, set] = useState(() => { try { return localStorage.getItem(`pathway:${key}`) ?? or } catch { return or } })
  return [value, (v: string) => { set(v); try { localStorage.setItem(`pathway:${key}`, v) } catch { /* lasts for this visit */ } }] as const
}

function useMedia(query: string) {
  return useSyncExternalStore((cb) => {
    const m = matchMedia(query)
    m.addEventListener('change', cb)
    return () => m.removeEventListener('change', cb)
  }, () => matchMedia(query).matches, () => false)
}
/** Wide enough to dock the side panel next to the page. */
export const useWide = () => useMedia('(min-width: 1200px)')
export const usePhone = () => useMedia('(max-width: 767px)')

/** Keeps a floating box beside its trigger and inside the window. */
function place(box: HTMLElement, at: DOMRect, gap = 6) {
  const { width, height } = box.getBoundingClientRect()
  const below = at.bottom + gap + height <= innerHeight - 8 || at.top - gap - height < 8
  box.style.left = `${Math.max(8, Math.min(at.left, innerWidth - width - 8))}px`
  box.style.top = `${below ? Math.min(at.bottom + gap, innerHeight - height - 8) : at.top - gap - height}px`
}

/** A button known by its icon. The label is its name and its tooltip. */
export function IconButton({ icon, label, keys, size, className = 'icon-btn', ...rest }: { icon: LucideIcon; label: string; keys?: string; size?: number } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <Tip text={keys ? `${label} (${keys})` : label} silent>
    <button type="button" className={className} aria-label={label} {...rest}><Icon as={icon} size={size} /></button>
  </Tip>
}
/** Extra explanation on hover and focus; Escape hides it. `silent` when the text only repeats the button's name. */
export function Tip({ text, children, silent }: { text: string; children: ReactNode; silent?: boolean }) {
  const id = useId()
  const box = useRef<HTMLSpanElement>(null)
  const wrap = useRef<HTMLSpanElement>(null)
  const timer = useRef(0)
  const show = (wait: number) => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const target = wrap.current?.firstElementChild
      if (!box.current?.isConnected || !target) return
      box.current.showPopover()
      place(box.current, target.getBoundingClientRect())
    }, wait)
  }
  const hide = () => { clearTimeout(timer.current); if (box.current?.matches(':popover-open')) box.current.hidePopover() }
  useEffect(() => () => clearTimeout(timer.current), [])
  return <span ref={wrap} style={{ display: 'contents' }} aria-describedby={silent ? undefined : id}
    onMouseEnter={() => show(350)} onMouseLeave={hide} onFocus={(e) => e.target.matches(':focus-visible') && show(0)} onBlur={hide} onClick={hide}
    onMouseOver={() => { if (!timer.current) show(350) }} onKeyDown={(e) => { if (e.key === 'Escape') hide() }}>
    {children}<span ref={box} id={id} popover="manual" role="tooltip" className="tip" aria-hidden={silent || undefined}>{text}</span>
  </span>
}
/** A dropdown. Children are buttons, links, `h3` and `hr`; choosing one closes it. Set `keep` for menus of checkboxes. */
export function Menu({ trigger, label, children, keep, className = 'btn', disabled }: { trigger: ReactNode; label?: string; children: ReactNode; keep?: boolean; className?: string; disabled?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const items = () => [...box.current!.querySelectorAll<HTMLElement>('button:not(:disabled), a, input')]
  return <>
    <button ref={button} type="button" className={className} aria-label={label} aria-haspopup="true" aria-expanded={open} disabled={disabled} onClick={() => {
      if (open) return box.current?.hidePopover()
      // Contents must exist before the box is measured and focused.
      flushSync(() => setOpen(true))
      box.current!.showPopover()
      place(box.current!, button.current!.getBoundingClientRect())
      items()[0]?.focus()
    }}>{trigger}</button>
    <div ref={box} popover="auto" className="menu" onToggle={(e) => setOpen(e.newState === 'open')}
      onClick={(e) => { if (!keep && (e.target as Element).closest('button, a')) box.current?.hidePopover() }}
      onKeyDown={(e) => {
        const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
        if (e.key === 'Escape') { e.stopPropagation(); box.current?.hidePopover(); button.current?.focus() }
        if (!step || (e.target as Element).matches('input[type=range], input[type=number], select')) return
        e.preventDefault()
        const all = items()
        all[(all.indexOf(document.activeElement as HTMLElement) + step + all.length) % all.length]?.focus()
      }}>{open && children}</div>
  </>
}

type LayerProps = { title: ReactNode; label: string; onClose: () => void; children: ReactNode; footer?: ReactNode; actions?: ReactNode; back?: ReactNode }
const Layer = ({ title, onClose, children, footer, actions, back }: LayerProps) => (
  <div className="layer">
    <header>{back}<h2>{title}</h2>{actions}<IconButton icon={X} label="Close" keys="Esc" onClick={onClose} /></header>
    <div className="layer-body">{children}</div>
    {footer && <footer>{footer}</footer>}
  </div>
)
/** Opens a native dialog, which traps focus and gives it back on close. */
function Dialog({ className, label, onClose, children, style }: { className: string; label: string; onClose: () => void; children: ReactNode; style?: React.CSSProperties }) {
  const ref = useRef<HTMLDialogElement>(null)
  // A layout effect closes the dialog before React removes it, so the browser can restore focus.
  useLayoutEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    // Start at the dialog itself, not on its first button. Bare dialogs, such as search, start in their field.
    if (d.querySelector('.layer')) d.focus()
    return () => d.close()
  }, [])
  return <dialog ref={ref} tabIndex={-1} className={className} style={style} aria-label={label} onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose() } }}
    onMouseDown={(e) => { if (e.target === ref.current) onClose() }}>{children}</dialog>
}
/** `bare` drops the header and padding for content that brings its own. */
export const Modal = ({ width = 560, className = '', bare, ...p }: LayerProps & { width?: number; className?: string; bare?: boolean }) => (
  <Dialog className={`modal ${className}`} label={p.label} onClose={p.onClose} style={{ '--w': `${width}px` } as React.CSSProperties}>{bare ? p.children : <Layer {...p} />}</Dialog>
)
/**
 * The inspector. On wide screens it sits beside the page, which stays usable; on small ones it covers the screen.
 * Give it a `key` so a new subject starts at the top.
 */
export function Panel(p: LayerProps) {
  const wide = useWide()
  return wide ? <Docked {...p} /> : <Dialog className="panel sheet" label={p.label} onClose={p.onClose}><Layer {...p} /></Dialog>
}
function Docked(p: LayerProps) {
  const ref = useRef<HTMLElement>(null)
  const close = useRef(p.onClose)
  close.current = p.onClose
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null
    ref.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open], [popover=auto]:popover-open')) close.current() }
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
      // Only take focus back if it would otherwise be lost with the panel.
      if (from?.isConnected && (!document.activeElement || document.activeElement === document.body || ref.current?.contains(document.activeElement))) from.focus({ preventScroll: true })
    }
  }, [])
  return <aside ref={ref} className="panel docked" aria-label={p.label} tabIndex={-1}><Layer {...p} /></aside>
}
