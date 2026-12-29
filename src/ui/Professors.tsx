'use client'
import { ArrowUpDown, Check, ChevronDown, GitCompareArrows, Search, X } from 'lucide-react'
import { useState } from 'react'
import { NO_FILTERS, decode, encode, type Filters } from '../domain/discover'
import { Empty, Icon, IconButton, Menu } from './kit'
import { Face, RatingsLink } from './parts'
import { SORTS, choices, findProfs, surname, type Row, type Sort } from './ProfessorsFind'
import { courseOf, hue, plural, profOf, useUni } from './store'
import './Professors.css'

const MOST = 3
const STEP = 60

export function Professors() {
  const { uni, term, ctx, route, go } = useUni()
  const f = decode(route.f ?? '')
  const sort: Sort = route.tab && Object.hasOwn(SORTS, route.tab) ? (route.tab as Sort) : 'you'
  const [picked, setPicked] = useState<string[]>([])
  const [size, setSize] = useState(STEP)
  const set = (more: Partial<Filters>) => { setSize(STEP); go({ f: encode({ ...f, ...more }) || undefined }, true) }
  const { rows, total, hidden } = findProfs(ctx, f, sort)
  const filtered = !!route.f
  const narrowed = encode({ ...f, text: '' }) !== ''
  const flip = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(0, MOST)))
  const compare = (ids: string[]) => go({ compare: `profs:${ids}` })
  const depts = [...new Set(uni.instructors.map((i) => i.dept))].sort()

  const toggle = (key: 'offered' | 'counts' | 'fits', label: string) =>
    <button type="button" className="pill" aria-pressed={f[key]} onClick={() => set({ [key]: !f[key] })}>{label}</button>

  return <div className="page prof-page">
    <header className="page-head">
      <div><h1>Professors</h1><p>See who teaches what you need, and which of their sections fit your week.</p>{uni.sectionsFrom && <p className="small soft">Pathway knows who teaches computer science and journalism only. For other courses, look in {uni.registrar.name}.</p>}</div>
    </header>

    {!filtered && <Choices compare={compare} />}

    <section className="section" aria-label="All professors">
      <div className="prof-search">
        <Icon as={Search} />
        <input type="search" className="input" aria-label="Search professors" placeholder={`Name, course or department, such as ${uni.sample.saved[0]}`} value={f.text} onChange={(e) => set({ text: e.target.value })} />
        {f.text && <IconButton icon={X} label="Clear search" onClick={() => set({ text: '' })} />}
      </div>
      <div className="prof-filters">
        <div className="pills" role="group" aria-label="Filters">
          <Menu keep className={`pill${f.dept.length ? ' on' : ''}`} trigger={<>{f.dept.length === 1 ? f.dept[0] : f.dept.length ? `${f.dept.length} departments` : 'Department'}<Icon as={ChevronDown} size={13} /></>}>
            {depts.map((d) => <label key={d} className="check prof-dept"><input type="checkbox" checked={f.dept.includes(d)} onChange={() => set({ dept: f.dept.includes(d) ? f.dept.filter((x) => x !== d) : [...f.dept, d] })} />{d}</label>)}
          </Menu>
          {toggle('counts', 'Teaches what I need')}
          {toggle('fits', 'Fits my timetable')}
          {toggle('offered', `Teaching in ${term.name}`)}
          {narrowed && <button type="button" className="btn plain" onClick={() => set({ ...NO_FILTERS, text: f.text })}>Clear filters</button>}
        </div>
      </div>
      <div className="between prof-count">
        <p role="status"><span className="strong">{plural(total, 'professor')}</span>{f.text.trim() && <span className="soft"> for "{f.text.trim()}"</span>}</p>
        <Menu className="btn plain" label={`Sort: ${SORTS[sort]}`} trigger={<><Icon as={ArrowUpDown} />{SORTS[sort]}</>}>
          {(Object.keys(SORTS) as Sort[]).map((k) => <button key={k} type="button" role="menuitemradio" aria-checked={k === sort} onClick={() => go({ tab: k === 'you' ? undefined : k }, true)}><span className="grow">{SORTS[k]}</span>{k === sort && <Icon as={Check} />}</button>)}
        </Menu>
      </div>

      {!!total && <div className="prof-row prof-heads" aria-hidden="true"><span /><span /><span>Professor</span><span>In {term.name}</span><span>Ratings</span></div>}
      {!!total && <ul className="list" aria-label="Professors">{rows.slice(0, size).map((r) => <ProfRow key={r.who.id} row={r} picked={picked.includes(r.who.id)} full={picked.length >= MOST} flip={() => flip(r.who.id)} />)}</ul>}
      {total > size && <p><button type="button" className="btn" onClick={() => setSize(size + STEP)}>Show more professors</button></p>}
      {!total && <Empty title={f.text.trim() ? `No professor matches "${f.text.trim()}"${narrowed ? ' with these filters' : ''}` : 'No professor passes every filter'}>
        <p>{hidden.length ? 'Lifting one filter brings some back.' : narrowed ? 'Clear the filters to see everyone again.' : 'Try a surname, a course code or a department.'}</p>
        {!hidden.length && <button type="button" className="btn" onClick={() => go({ f: undefined }, true)}>Show all professors</button>}
      </Empty>}
      {!!hidden.length && <p className="prof-hidden small soft">Left out: {hidden.slice(0, 4).map((h) => <button key={h.why} type="button" className="pill" onClick={() => set(h.off)}>{h.count} {h.why}<span className="strong">Show</span></button>)}</p>}
    </section>

    {!!picked.length && <div className="prof-tray" role="region" aria-label="Compare professors">
      <p><span className="strong">{picked.map((id) => surname(profOf(uni, id)!)).join(', ')}</span> <span className="soft">{picked.length === 1 ? 'Pick one or two more to compare' : picked.length === MOST ? 'That is the most you can compare' : 'You can add one more'}</span></p>
      <button type="button" className="btn plain" onClick={() => setPicked([])}>Clear</button>
      <button type="button" className="btn primary" disabled={picked.length < 2} onClick={() => compare(picked)}><Icon as={GitCompareArrows} />Compare {picked.length}</button>
    </div>}
  </div>
}

function ProfRow({ row: { who, now }, picked, full, flip }: { row: Row; picked: boolean; full: boolean; flip: () => void }) {
  const { uni, profile, route, term, go } = useUni()
  return <li className={`item hoverable prof-row${route.prof === who.id ? ' open' : ''}`}>
    <label className="prof-pick"><input type="checkbox" checked={picked} disabled={full && !picked} onChange={flip} /><span className="sr">Compare {who.name}</span></label>
    <Face name={who.name} code={now[0]} />
    <div className="prof-who">
      <button type="button" className="prof-open" onClick={() => go({ prof: who.id })}>{who.name}</button>
      <span className="small soft">{who.dept}</span>
    </div>
    <div className="prof-now small">
      {now.slice(0, 3).map((c) => <button key={c} type="button" className={`prof-code chip-code ${hue(profile, c)}`} onClick={() => go({ course: c, prof: undefined })}><span className="sr">Open </span>{c}</button>)}
      {now.length > 3 && <span className="soft">+{now.length - 3}<span className="sr"> more</span></span>}
      {!now.length && <span className="soft">Not teaching<span className="sr"> in {term.name}</span></span>}
    </div>
    <div className="prof-score"><RatingsLink uni={uni} name={who.name} /></div>
  </li>
}

/** Starts from the decision a student has to make, not from a directory. */
function Choices({ compare }: { compare: (ids: string[]) => void }) {
  const { uni, profile, term, ctx, go } = useUni()
  const list = choices(ctx)
  if (!list.length) return null
  return <section className="section" aria-labelledby="prof-choices">
    <header><h2 id="prof-choices">You have a choice of professor in {term.name}</h2></header>
    <ul className="prof-pairs">{list.map(({ code, ids, why }) => <li key={code} className={`prof-pair ${hue(profile, code)}`}>
      <div className="prof-pair-course"><button type="button" className="prof-code strong" onClick={() => go({ course: code, prof: undefined })}>{code}</button><p>{courseOf(uni, code)!.title}</p><p className="small">{why}</p></div>
      <ul className="prof-pair-who">{ids.slice(0, MOST).map((id) => <li key={id}><Face name={profOf(uni, id)!.name} code={code} /><div><button type="button" className="prof-link strong" onClick={() => go({ prof: id })}>{profOf(uni, id)!.name}</button><RatingsLink uni={uni} name={profOf(uni, id)!.name} /></div></li>)}</ul>
      <button type="button" className="btn" onClick={() => compare(ids.slice(0, MOST))}><Icon as={GitCompareArrows} />Compare<span className="sr"> professors for {code}</span></button>
    </li>)}</ul>
  </section>
}
