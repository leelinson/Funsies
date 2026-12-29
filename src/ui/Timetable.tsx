'use client'
import { BookmarkPlus, CalendarClock, CalendarPlus, Check, ChevronDown, ClipboardCheck, Footprints, Layers, Sparkles } from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { applyVariation, choose, saveVariation, setSections } from '../domain/edit'
import { around, DAYS, DAY_NAMES, check, clashes, clock, explain, measure, running, siblings, swaps, when } from '../domain/timetable'
import type { Day, Section } from '../domain/types'
import { Icon, Menu, Modal, Note, Segmented, Tabs, Tag, usePhone } from './kit'
import { courseOf, credits, hue, plural, profOf, sectionsOf, useUni } from './store'
import { NoSections } from './parts'
import { TimetableChecklist } from './TimetableChecklist'
import { agenda, both, codes, conflicts, minutes, nice, type Conflict } from './TimetableFacts'
import { TimetableImport } from './TimetableImport'
import { TimetableInspector, type Picked } from './TimetableInspector'
import { TimetableOptions } from './TimetableOptions'
import { BlockForm, NEW_BLOCK, type Draft } from './TimetablePrefs'
import { TimetableRail } from './TimetableRail'
import { Week, type Target } from './Week'
import './Timetable.css'

const WEEK: Day[] = [1, 2, 3, 4, 5]

export function Timetable() {
  const { uni, profile, term, route, change, go, ctx } = useUni()
  const phone = usePhone()
  const [view, setView] = useState<'day' | 'week' | 'list' | null>(null)
  const [day, setDay] = useState<Day | null>(null)
  const [picked, setPicked] = useState<Picked | null>(null)
  const [ghost, setGhost] = useState<Section[]>([])
  const [draft, setDraft] = useState<Draft | null>(null)
  const [naming, setNaming] = useState(false)

  const shown = running(uni, profile, term.id)
  const mine = profile.plan.filter((p) => p.term === term.id)
  const troubles = conflicts(uni, shown, profile.blocks)
  const bad = troubles.flatMap((c) => [c.a.id, ...(c.b ? [c.b.id] : [])])
  const loose = shown.filter((s) => !Array.isArray(s.meetings))
  const weekend = shown.filter((s) => Array.isArray(s.meetings) && s.meetings.some((m) => m.day > 5))
  const active = picked && shown.find((s) => s.course === picked.code && s.comp === (picked.comp ?? s.comp))
  const variations = profile.variations.filter((v) => v.term === term.id)
  const saved = (sections: string[]) => sections.slice().sort().join()
  const current = saved(mine.flatMap((p) => p.sections))
  const today = day ?? WEEK.find((d) => agenda(uni, d, shown, []).length) ?? 1
  const look = view ?? (phone ? 'day' : 'week')
  const options = route.tab === 'options'
  const total = mine.reduce((n, p) => n + (courseOf(uni, p.code)?.credits ?? 0), 0)
  const m = measure(shown)

  const pick = (p: Picked) => {
    if (route.course || route.prof) go({ course: undefined, prof: undefined }, true)
    setGhost([])
    setPicked(p)
  }
  const targetsFor = (s: Section): Target[] => (s.term !== term.id ? [] : siblings(uni, s.course, s.term)
    .filter((x) => x.comp === s.comp && x.id !== s.id && x.status !== 'cancelled').map((section) => {
      const fit = check(ctx, section, around(ctx, section))
      return { section, ok: !clashes(fit), note: explain(uni, fit) || (section.status === 'full' ? 'Full' : profOf(uni, section.instructor)?.name ?? 'Fits') }
    }))
  const move = (_: Section, to: Section) => { const { edit, say } = choose(ctx, to); change(edit, say) }
  const calendar = { profile, sections: shown, ghost: ghost.filter((g) => !shown.includes(g)), blocks: profile.blocks, bad, active: active?.id, instructor: (s: Section) => profOf(uni, s.instructor)?.name,
    onPick: (s: Section) => pick({ code: s.course, comp: s.comp }), onBlock: setDraft, targetsFor, onMove: move,
    onDraw: (d: Day, start: number, end: number) => setDraft({ ...NEW_BLOCK, days: [d], start, end }) }

  return <div className="page wide timetable">
    <header className="page-head">
      <div><h1>{term.name} timetable</h1>
        <p>{mine.length ? `${plural(mine.length, 'course')}, ${credits(uni, total)}. ${m.days ? `Classes on ${plural(m.days, 'day')}, between ${clock(m.earliest!)} and ${clock(m.latest!)}.` : 'No class times chosen yet.'}` : 'Plan a week around your life, then take the section codes to the registrar.'}</p></div>
      <div className="row wrap">
        <Menu trigger={<><Icon as={Layers} />Saved<span className="sr"> timetables, </span><span className="count">{variations.length}</span><Icon as={ChevronDown} size={14} /></>}>
          <button type="button" disabled={!mine.length} onClick={() => setNaming(true)}><Icon as={BookmarkPlus} />Save this timetable</button>
          {variations.length > 0 && <><hr /><h3>Switch to</h3>{variations.map((v) => {
            const on = saved(v.plan.flatMap((p) => p.sections)) === current && v.plan.length === mine.length && v.plan.every((p) => mine.some((x) => x.code === p.code))
            return <button key={v.id} type="button" onClick={() => change(applyVariation(v.id), `Switched to ${v.name}`)}><span className="grow">{v.name}</span>{on && <><Icon as={Check} /><span className="sr">In use</span></>}</button>
          })}<hr /><button type="button" onClick={() => go({ tab: 'options' })}>Compare them</button></>}
        </Menu>
        <button type="button" className="btn" onClick={() => go({ checklist: '1' })}><Icon as={ClipboardCheck} />Review and export</button>
        {uni.noSections && <button type="button" className="btn" onClick={() => go({ tab: 'add' })}><Icon as={CalendarPlus} />Add class times</button>}
        {!options && <button type="button" className="btn primary timetable-find" disabled={!mine.length} onClick={() => go({ tab: 'options' })}><Icon as={Sparkles} />Find timetables</button>}
      </div>
    </header>
    {uni.noSections && !shown.length && <Note><NoSections uni={uni} /><p>Copy your schedule from {uni.registrar.name} and Pathway puts the classes on your week.</p><p><button type="button" className="btn primary" onClick={() => go({ tab: 'add' })}>Add my class times</button></p></Note>}
    <Tabs label="Timetable views" value={options ? 'options' : 'week'} onChange={(t) => { setPicked(null); go({ tab: t === 'options' ? t : undefined }) }}
      options={[{ value: 'week', label: 'My week' }, { value: 'options', label: 'Compare timetables' }]} />

    {options ? <TimetableOptions key={term.id} onEdit={setDraft} /> : <div className={`timetable-work${mine.length ? '' : ' empty-week'}`}>
      <div className="stack timetable-cal">
        {troubles.length > 0 && <Troubles list={troubles} preview={setGhost} />}
        <div className="between wrap timetable-bar">
          {look === 'day' ? <div className="timetable-strip" role="group" aria-label="Day">{WEEK.map((d) => {
            const n = agenda(uni, d, shown, []).length
            return <button key={d} type="button" aria-pressed={d === today} onClick={() => setDay(d)}>{DAYS[d]}<span className="tiny">{n || 'Free'}{n > 0 && <span className="sr"> {n === 1 ? 'class' : 'classes'}</span>}</span></button>
          })}</div> : <p className="small soft timetable-hint">{look === 'list' ? 'Your week in order, with the breaks between classes.' : mine.length ? 'Drag a class to see its other times. Drag across free space to block it off.' : 'Drag across the week to block off work or practice first.'}</p>}
          <Segmented label="Show classes as" value={look} onChange={setView} options={[...(phone ? [{ value: 'day' as const, label: 'Day' }] : []), { value: 'week', label: 'Week' }, { value: 'list', label: 'List' }]} />
        </div>
        {loose.length > 0 && <div className="pills"><span className="small soft">No set time</span>{loose.map((s) => (
          <button key={s.id} type="button" className="pill" onClick={() => pick({ code: s.course, comp: s.comp })}><i className={`dot ${hue(profile, s.course)}`} aria-hidden="true" />{s.course} {s.code}, {s.meetings === 'tba' ? 'not announced' : 'online'}</button>))}</div>}
        {weekend.length > 0 && <div className="pills"><span className="small soft">On the weekend</span>{weekend.map((s) => (
          <button key={s.id} type="button" className="pill" onClick={() => pick({ code: s.course, comp: s.comp })}><i className={`dot ${hue(profile, s.course)}`} aria-hidden="true" /><span className="timetable-wrap">{s.course} {s.code}, {when(s)}</span></button>))}</div>}
        {look === 'list' ? <List sections={shown} troubles={troubles} onPick={pick} onEdit={setDraft} /> : <Week {...calendar} days={look === 'day' ? [today] : WEEK} />}
        <p className="tiny soft">{uni.noSections ? `Check class times in ${uni.registrar.name}. A plan, not a booking.` : `Times from ${uni.links.sections.name}, read on ${nice(uni.dataAsOf)}. A plan, not a booking.`}</p>
      </div>
      <TimetableRail shown={shown} onPick={pick} onEdit={setDraft} preview={setGhost} />
    </div>}

    {/* A course or professor opened from here sits on top, so Escape has to reach that one first. */}
    {picked && !options && <TimetableInspector key={picked.code} picked={picked} onPick={setPicked} preview={setGhost} onClose={() => { if (!route.course && !route.prof) setPicked(null) }} />}
    {draft && <BlockForm draft={draft} onClose={() => setDraft(null)} />}
    {route.tab === 'add' && <TimetableImport onClose={() => go({ tab: undefined }, true)} />}
    {naming && <SaveForm taken={variations.length} onClose={() => setNaming(false)} />}
    {route.checklist && <TimetableChecklist shown={shown} onFix={(p) => { go({ checklist: undefined, tab: undefined }, true); pick(p) }} />}
  </div>
}

/** Each overlap with the moves that settle it, so nobody has to work them out. */
function Troubles({ list, preview }: { list: Conflict[]; preview: (s: Section[]) => void }) {
  const { profile, change, go, ctx } = useUni()
  const locked = (code: string) => Number(!!profile.plan.find((p) => p.code === code)?.locked)
  return <Note tone="bad"><div className="stack">
    {list.length > 1 && <div className="between wrap"><strong>{list.length} overlaps this week</strong><button type="button" className="link" onClick={() => go({ tab: 'options' })}>Find a timetable without them</button></div>}
    <ul className="stack">{list.map(({ a, b, block }) => {
      // A locked course stays put while the other one can still move.
      const ways = [...new Set([a.course, ...(b ? [b.course] : [])])].sort((x, y) => locked(x) - locked(y)).flatMap((code) => {
        const now = profile.plan.find((p) => p.code === code)!.sections
        return swaps(ctx, code).slice(0, b ? 1 : 2).map(({ sections }) => ({ code, sections, fresh: sections.filter((s) => !now.includes(s.id)) }))
      })
      return <li key={a.id + (b?.id ?? block!.id)} className="timetable-trouble">
        <p>{a.course} {a.code} overlaps {b ? `${b.course} ${b.code}` : block!.label}.{!ways.length && ` No other section fits as things are. ${b ? 'Free up some time, or take one of them in another term.' : 'Change the commitment, or take the course in another term.'}`}</p>
        {ways.length > 0 && <div className="row wrap">{ways.map((w) => (
          <button key={w.code + codes(w.sections)} type="button" className="btn timetable-fix" title={w.fresh.map((s) => `${s.code}, ${when(s)}`).join('. ')} onMouseEnter={() => preview(w.fresh)} onMouseLeave={() => preview([])} onFocus={() => preview(w.fresh)} onBlur={() => preview([])}
            onClick={() => { preview([]); change(setSections(w.code, w.sections.map((s) => s.id)), `${w.code} is now ${codes(w.sections)}`) }}>Move {w.code} to {codes(w.fresh)}</button>))}</div>}
      </li>
    })}</ul></div></Note>
}

/** The same week in words, with the breaks and walks a picture leaves out. */
function List({ sections, troubles, onPick, onEdit }: { sections: Section[]; troubles: Conflict[]; onPick: (p: Picked) => void; onEdit: (d: Draft) => void }) {
  const { uni, profile } = useUni()
  const hits = (s: Section) => troubles.flatMap(({ a, b, block }) => (a === s ? [b ? `${b.course} ${b.code}` : block!.label] : b === s ? [`${a.course} ${a.code}`] : []))
  return <div className="stack loose">{WEEK.map((day) => {
    const rows = agenda(uni, day, sections, profile.blocks)
    return <section key={day} className="section" aria-labelledby={`timetable-day-${day}`}>
      <h2 id={`timetable-day-${day}`}>{DAY_NAMES[day]}</h2>
      {rows.length ? <ul className="list">{rows.map(({ section: s, block, start, end, weeks, gap, walk }, i) => {
        const late = walk !== null && gap < walk && !(s && hits(s).length)
        return <Fragment key={i}>
          {(gap >= 30 || late) && <li className={`timetable-gap small ${late ? 'late' : 'soft'}`}><Icon as={late ? Footprints : CalendarClock} size={13} />{late ? `${walk} minute walk with ${gap ? `only ${gap} minutes` : 'no break'} to make it` : `${minutes(gap)} free`}</li>}
          <li><button type="button" className="item timetable-row" onClick={() => (s ? onPick({ code: s.course, comp: s.comp }) : onEdit(block!))}>
            <span className="timetable-time nums small">{clock(start)}<span className="soft block">{clock(end)}</span></span>
            {s ? <i className={`dot ${hue(profile, s.course)}`} aria-hidden="true" /> : <i className="timetable-hatch" aria-hidden="true" />}
            <span className="grow stack tight" style={{ gap: 0 }}><span className="strong">{s ? `${s.course} ${s.code}` : block!.label}{weeks && `, ${weeks} weeks`}</span>
              {s && <span className="small soft">{[profOf(uni, s.instructor)?.name, uni.places.find((p) => p.id === s.place)?.name].filter(Boolean).join(', ') || courseOf(uni, s.course)?.title}</span>}
              {s && hits(s).length > 0 && <Tag tone="bad">Overlaps {both(hits(s))}</Tag>}</span>
          </button></li>
        </Fragment>
      })}</ul> : <p className="soft">Nothing on.</p>}
    </section>
  })}</div>
}

function SaveForm({ taken, onClose }: { taken: number; onClose: () => void }) {
  const { uni, profile, term, change } = useUni()
  const [name, setName] = useState(`${term.name} ${String.fromCharCode(65 + (taken % 26))}`)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { input.current?.select() }, [])
  const list = profile.plan.filter((p) => p.term === term.id)
  return <Modal title="Save this timetable" label="Save this timetable" width={420} onClose={onClose}
    footer={<><button type="submit" form="timetable-save" className="btn primary" disabled={!name.trim()}>Save timetable</button><button type="button" className="btn plain" onClick={onClose}>Cancel</button></>}>
    <form id="timetable-save" className="stack" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; change(saveVariation(name.trim()), `${name.trim()} saved`); onClose() }}>
      <label className="field"><span>Name</span><input ref={input} className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
      <p className="small soft">Keeps {list.map((p) => `${p.code}${p.sections.length ? ` (${sectionsOf(uni, p.sections).map((s) => s.code).join(', ')})` : ''}`).join(', ')}. You can carry on changing your week and come back to this one.</p>
    </form>
  </Modal>
}
