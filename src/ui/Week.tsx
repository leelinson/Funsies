'use client'
import { useRef, useState, type PointerEvent as Point } from 'react'
import { DAYS, clock, when } from '../domain/timetable'
import type { Block, Day, Profile, Section } from '../domain/types'
import { hue } from './store'

/** A real section a dragged class could move to. */
export type Target = { section: Section; ok: boolean; note: string }
type Box = { key: string; start: number; end: number }
const ALL: Day[] = [1, 2, 3, 4, 5]
const SNAP = 30

/** Overlapping boxes share a lane side by side, so none hides another. */
function split<T extends Box>(boxes: T[]) {
  return boxes.map((b) => {
    const over = boxes.filter((x) => x.start < b.end && b.start < x.end)
    return { ...b, at: over.indexOf(b), of: over.length }
  })
}

/**
 * The calendar. Dragging a class shows the published sections it can move to; dragging across free space draws a commitment.
 * Both have a keyboard route: open the class, or use the commitments form.
 */
export function Week({ profile, sections, ghost = [], blocks = [], bad = [], active, days = ALL, instructor, onPick, onBlock, targetsFor, onMove, onDraw }: {
  profile: Profile
  sections: Section[]
  /** Sections being considered, drawn dashed. */
  ghost?: Section[]
  blocks?: Block[]
  /** Section ids with a problem. */
  bad?: string[]
  /** Id of the section open in the side panel. */
  active?: string
  days?: Day[]
  instructor?: (s: Section) => string | undefined
  onPick?: (s: Section) => void
  onBlock?: (b: Block) => void
  targetsFor?: (s: Section) => Target[]
  onMove?: (from: Section, to: Section) => void
  onDraw?: (day: Day, start: number, end: number) => void
}) {
  const grid = useRef<HTMLDivElement>(null)
  const start = useRef<{ x: number; y: number; section?: Section; day?: Day; min?: number } | null>(null)
  const moved = useRef(false)
  const [drag, setDrag] = useState<{ section: Section; targets: Target[]; over?: string } | null>(null)
  const [draw, setDraw] = useState<{ day: Day; from: number; to: number } | null>(null)

  const all = [...sections, ...ghost]
  const shown = [...all, ...(drag?.targets.map((t) => t.section) ?? [])]
  const times = shown.flatMap((s) => (Array.isArray(s.meetings) ? s.meetings : []))
  const from = Math.floor(Math.min(540, ...times.map((m) => m.start)) / 60) * 60
  const to = Math.ceil(Math.max(1080, ...times.map((m) => m.end)) / 60) * 60
  const hours = Array.from({ length: (to - from) / 60 }, (_, i) => from + i * 60)
  const place = (a: number, b: number) => ({
    top: `${((Math.max(a, from) - from) / (to - from)) * 100}%`, height: `${((Math.min(b, to) - Math.max(a, from)) / (to - from)) * 100}%`,
  })
  const side = (at: number, of: number) => (of > 1 ? { left: `calc(${(100 * at) / of}% + 1px)`, right: `calc(${(100 * (of - at - 1)) / of}% + 2px)` } : {})
  const on = (list: Section[], day: Day) => split(list.flatMap((s) => (Array.isArray(s.meetings) ? s.meetings : [])
    .filter((m) => m.day === day).map((m) => ({ key: `${s.id} ${m.start}`, start: m.start, end: m.end, s, m }))))

  const under = (e: Point) => {
    const lane = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.classList.contains('wk-lane')) as HTMLElement | undefined
    if (!lane) return null
    const r = lane.getBoundingClientRect()
    return { day: Number(lane.dataset.day) as Day, min: Math.max(from, Math.min(to, from + ((e.clientY - r.top) / r.height) * (to - from))) }
  }
  const down = (e: Point, section?: Section) => {
    // Touch keeps scrolling; tapping a class opens the same choices.
    if (e.button || e.pointerType === 'touch') return
    moved.current = false
    if (section) { if (onMove && targetsFor) start.current = { x: e.clientX, y: e.clientY, section } }
    else if (onDraw) {
      const at = under(e)
      if (at) start.current = { x: e.clientX, y: e.clientY, day: at.day, min: Math.floor(at.min / SNAP) * SNAP }
    }
  }
  const move = (e: Point) => {
    const s = start.current
    if (!s || (!moved.current && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 6)) return
    if (!moved.current) {
      moved.current = true
      grid.current?.setPointerCapture(e.pointerId)
      if (s.section) setDrag({ section: s.section, targets: targetsFor!(s.section) })
    }
    if (s.section) {
      const id = document.elementsFromPoint(e.clientX, e.clientY).map((x) => (x as HTMLElement).dataset?.target).find(Boolean)
      setDrag((d) => d && (d.over === id ? d : { ...d, over: id }))
    } else {
      const at = under(e)
      const end = at ? Math.ceil(at.min / SNAP) * SNAP : s.min!
      setDraw({ day: s.day!, from: Math.min(s.min!, end), to: Math.max(s.min! + SNAP, end) })
    }
  }
  const stop = (keep: boolean) => {
    if (keep && drag) {
      const target = drag.targets.find((t) => t.section.id === drag.over)
      if (target) onMove!(drag.section, target.section)
    }
    if (keep && draw) onDraw!(draw.day, draw.from, draw.to)
    start.current = null
    setDrag(null)
    setDraw(null)
  }

  return (
    <div className={`wk${drag ? ' dragging' : ''}`} ref={grid} style={{ '--rows': hours.length, '--days': days.length } as React.CSSProperties}
      onPointerMove={move} onPointerUp={() => stop(moved.current)} onPointerCancel={() => stop(false)}
      onKeyDown={(e) => { if (e.key === 'Escape' && drag) { e.stopPropagation(); stop(false) } }}>
      <div className="wk-hours" aria-hidden="true">{hours.map((h) => <span key={h} style={{ top: place(h, h + 60).top }}>{clock(h)}</span>)}</div>
      {days.map((day) => (
        <section className="wk-day" key={day} aria-label={DAYS[day]}>
          <h3>{DAYS[day]}</h3>
          <div className="wk-lane" data-day={day} onPointerDown={(e) => { if (e.target === e.currentTarget) down(e) }}>
            {blocks.filter((b) => b.days.includes(day) && b.start < to && b.end > from).map((b) => (
              <button type="button" key={b.id} className="wk-block" style={place(b.start, b.end)} disabled={!onBlock} onClick={() => onBlock?.(b)}
                aria-label={`${b.label}, ${DAYS[day]} ${clock(b.start)} to ${clock(b.end)}`}><span>{b.label}</span></button>
            ))}
            {on(all, day).map(({ key, s, m, at, of }) => {
              const who = instructor?.(s)
              const cls = `wk-class ${hue(profile, s.course)}${ghost.includes(s) ? ' ghost' : ''}${bad.includes(s.id) ? ' bad' : ''}${active === s.id ? ' active' : ''}${drag?.section.id === s.id ? ' lifted' : ''}${m.end - m.start < 75 ? ' short' : ''}`
              return <button type="button" key={key} className={cls} style={{ ...place(m.start, m.end), ...side(at, of) }} disabled={!onPick}
                onPointerDown={(e) => down(e, ghost.includes(s) ? undefined : s)} onClick={() => { if (!moved.current) onPick?.(s); moved.current = false }}
                aria-label={`${s.course} ${s.code}, ${when(s)}${who ? `, ${who}` : ''}${bad.includes(s.id) ? ', has a conflict' : ''}`}>
                <strong>{s.course}</strong><span>{s.code}{m.weeks ? `, ${m.weeks} weeks` : ''}</span><span className="wk-time">{clock(m.start)} to {clock(m.end)}</span>{who && <span className="wk-who">{who}</span>}
              </button>
            })}
            {drag && on(drag.targets.map((t) => t.section), day).map(({ key, s, m, at, of }) => {
              const t = drag.targets.find((x) => x.section === s)!
              return <div key={key} data-target={s.id} className={`wk-target ${hue(profile, s.course)}${t.ok ? '' : ' bad'}${drag.over === s.id ? ' over' : ''}`} style={{ ...place(m.start, m.end), ...side(at, of) }}>
                <strong>{s.code}</strong><span>{t.note}</span>
              </div>
            })}
            {draw?.day === day && <div className="wk-draw" style={place(draw.from, draw.to)}>{clock(draw.from)} to {clock(draw.to)}</div>}
          </div>
        </section>
      ))}
    </div>
  )
}
