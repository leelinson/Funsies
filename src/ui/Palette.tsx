'use client'
import { BookOpen, CalendarDays, CalendarPlus, Compass, GraduationCap, House, ListChecks, Moon, School, Search, Settings, Sparkles, Bookmark, User, type LucideIcon } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { left, specific } from '../domain/audit'
import { NO_FILTERS, encode, parseIntent } from '../domain/discover'
import { openTerms } from '../domain/roadmap'
import { search } from '../domain/search'
import { universities } from '../data'
import { Icon, Kbd, Modal } from './kit'
import { num, useUni, type View } from './store'

type Entry = { id: string; group: string; label: string; hint?: string; icon: LucideIcon; run: () => void }
export const SCREENS: { view: View; label: string; icon: LucideIcon; key: string }[] = [
  { view: 'overview', label: 'Overview', icon: House, key: 'O' }, { view: 'degree', label: 'My degree', icon: GraduationCap, key: 'D' },
  { view: 'explore', label: 'Explore courses', icon: Compass, key: 'E' }, { view: 'timetable', label: 'Timetable', icon: CalendarDays, key: 'T' },
  { view: 'professors', label: 'Professors', icon: User, key: 'P' }, { view: 'saved', label: 'Saved', icon: Bookmark, key: 'S' },
]

/** One search for everything: courses, professors, requirements, programs, screens and actions. */
export function Palette({ flipTheme }: { flipTheme: () => void }) {
  const { uni, profile, term, audit, ctx, go, open, enter, change, setPalette } = useUni()
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  const id = useId()
  const entries = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    const hit = (text: string) => words.every((w) => text.toLowerCase().includes(w))
    const act = (label: string, icon: LucideIcon, run: () => void, hint?: string): Entry => ({ id: label, group: 'Actions', label, icon, run, hint })
    const courses = q.trim() ? search(uni, q, term.id).slice(0, 6).map((c): Entry => ({
      id: c.code, group: 'Courses', label: `${c.code} ${c.title}`, hint: `${num(uni, c.credits)} cr`, icon: BookOpen, run: () => go({ course: c.code, prof: undefined }),
    })) : profile.saved.slice(0, 4).flatMap((code): Entry[] => {
      const c = uni.courses.find((x) => x.code === code)
      return c ? [{ id: c.code, group: 'Saved courses', label: `${c.code} ${c.title}`, icon: BookOpen, run: () => go({ course: c.code, prof: undefined }) }] : []
    })
    const profs = q.trim() ? uni.instructors.filter((p) => hit(`${p.name} ${p.dept}`)).slice(0, 4).map((p): Entry => ({
      id: p.id, group: 'Professors', label: p.name, hint: p.dept, icon: User, run: () => go({ prof: p.id }),
    })) : []
    const reqs = (audit?.lines ?? []).filter((l) => specific(l) && l.status === 'outstanding' && (!q.trim() || hit(`${l.req.label} ${l.group} requirement`))).slice(0, q.trim() ? 4 : 3).map((l): Entry => ({
      id: l.key, group: 'Requirements you still need', label: l.req.label, hint: `${l.unit === 'credits' ? num(uni, left(l)) : left(l)} ${l.unit} left`, icon: ListChecks,
      run: () => open('explore', { f: encode({ ...NO_FILTERS, req: l.key }) }),
    }))
    const screens = SCREENS.filter((s) => hit(s.label)).map((s): Entry => ({ id: s.view, group: 'Go to', label: s.label, icon: s.icon, hint: `G ${s.key}`, run: () => open(s.view) }))
    const actions = [
      ...(uni.noSections ? [] : [act('Generate timetable options', Sparkles, () => open('timetable', { tab: 'options' }))]),
      act('Compare plan scenarios', GraduationCap, () => open('degree', { tab: 'scenarios' })),
      act('Switch between light and dark', Moon, flipTheme),
      ...universities.filter((u) => u.id !== uni.id).map((u) => act(`Switch to ${u.name}`, School, () => { enter(u.id); open('overview') })),
      ...openTerms(uni).filter((t) => t.id !== term.id).map((t) => act(`Plan ${t.name}`, CalendarPlus, () => change((p) => ({ ...p, term: t.id }), `Now planning ${t.name}`))),
      act('Edit your details', Settings, () => open('setup')),
    ].filter((a) => hit(a.label))
    const ask: Entry[] = []
    if (q.trim()) {
      const { filters, read } = parseIntent(ctx, q)
      ask.push({ id: 'ask', group: 'Explore', label: `Find courses: ${q.trim()}`, hint: read.slice(0, 2).join(', '), icon: Search, run: () => open('explore', { f: encode(filters) }) })
    }
    // A sentence is a search, so it leads; a code or name goes straight to the thing.
    return words.length > 2 ? [...ask, ...courses, ...profs, ...reqs, ...screens, ...actions] : [...courses, ...profs, ...reqs, ...ask, ...screens, ...actions]
  }, [q, uni, profile.saved, term, audit, ctx, go, open, enter, change, flipTheme])
  const run = (e?: Entry) => { if (e) { setPalette(false); e.run() } }
  return <Modal bare width={620} className="palette" label="Search" title="Search" onClose={() => setPalette(false)}>
    <div className="palette-in">
      <div className="palette-search"><Icon as={Search} size={18} />
        <input autoFocus value={q} placeholder="Search courses, professors, requirements" aria-label="Search everything" role="combobox" aria-expanded="true" aria-controls={id} aria-activedescendant={entries[at] && `${id}${at}`}
          onChange={(e) => { setQ(e.target.value); setAt(0) }}
          onKeyDown={(e) => {
            const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
            if (step && entries.length) {
              e.preventDefault()
              const next = (at + step + entries.length) % entries.length
              setAt(next)
              document.getElementById(`${id}${next}`)?.scrollIntoView({ block: 'nearest' })
            }
            if (e.key === 'Enter') { e.preventDefault(); run(entries[at]) }
          }} />
        <button type="button" className="btn plain" onClick={() => setPalette(false)}>Close</button>
      </div>
      <div className="palette-list" id={id} role="listbox" aria-label="Results">
        {entries.map((e, i) => <div key={e.group + e.id} role="presentation">
          {e.group !== entries[i - 1]?.group && <h3 role="presentation">{e.group}</h3>}
          <div id={`${id}${i}`} role="option" aria-selected={i === at} className="palette-item" onMouseMove={() => setAt(i)} onClick={() => run(e)}>
            <Icon as={e.icon} /><span className="clip">{e.label}</span>{e.hint && <small>{e.hint}</small>}
          </div>
        </div>)}
        {!entries.length && <p className="soft" style={{ padding: 16 }}>Nothing matches. Try a course code, a professor or a topic.</p>}
      </div>
      <div className="palette-foot" aria-hidden="true"><span><Kbd>↑</Kbd><Kbd>↓</Kbd> move</span><span><Kbd>Enter</Kbd> open</span><span><Kbd>Esc</Kbd> close</span></div>
    </div>
  </Modal>
}
