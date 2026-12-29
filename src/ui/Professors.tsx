'use client'
import { ArrowUpDown, Check, ChevronDown, GitCompareArrows, Search, X } from 'lucide-react'
import { useState } from 'react'
import { NO_FILTERS, decode, encode, type Filters } from '../domain/discover'
import { hasReviews } from '../domain/reviews'
import { Demo, Empty, Icon, IconButton, Menu } from './kit'
import { NoSections, ProfScore } from './parts'
import { SORTS, choices, difficultyWord, findProfs, surname, type Row, type Sort } from './ProfessorsFind'
import { courseOf, plural, profOf, useUni } from './store'
import './Professors.css'

const MOST = 3

export function Professors() {
  const { uni, term, ctx, route, go } = useUni()
  const f = decode(route.f ?? '')
  const rated = hasReviews(uni)
  const sorts = (Object.keys(SORTS) as Sort[]).filter((k) => rated || k === 'you' || k === 'name')
  const sort = sorts.find((k) => k === route.tab) ?? 'you'
  const [picked, setPicked] = useState<string[]>([])
  const set = (more: Partial<Filters>) => go({ f: encode({ ...f, ...more }) || undefined }, true)
  const { groups, total, hidden } = findProfs(ctx, f, sort)
  const filtered = !!route.f
  const narrowed = encode({ ...f, text: '' }) !== ''
  const flip = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(0, MOST)))
  const compare = (ids: string[]) => go({ compare: `profs:${ids}` })
  const depts = [...new Set(uni.instructors.map((i) => i.dept))].sort()

  /** One limit out of a few, in a menu that says what is set. */
  const limit = (name: string, key: 'minRating' | 'maxDifficulty' | 'maxHours', say: (n: number) => string, options: number[]) => {
    const now = f[key]
    return <Menu className={`pill${now !== null ? ' on' : ''}`} trigger={<>{now === null ? name : say(now)}<Icon as={ChevronDown} size={13} /></>}>
      <h3>{name} in demo reviews</h3>
      {[null, ...options].map((n) => <button key={String(n)} type="button" role="menuitemradio" aria-checked={now === n} onClick={() => set({ [key]: n })}><span className="grow">{n === null ? 'Any' : say(n)}</span>{now === n && <Icon as={Check} />}</button>)}
    </Menu>
  }
  const toggle = (key: 'offered' | 'counts' | 'fits', label: string) =>
    <button type="button" className="pill" aria-pressed={f[key]} onClick={() => set({ [key]: !f[key] })}>{label}</button>

  if (uni.noSections) return <div className="page prof-page"><header className="page-head"><h1>Professors</h1></header><NoSections uni={uni} /></div>

  return <div className="page prof-page">
    <header className="page-head">
      <div><h1>Professors</h1><p>{rated ? 'See how someone teaches, what they expect and which of their sections fit your week.' : 'See who teaches what you need, which of their sections fit your week, and where to read their ratings.'}</p></div>
      {rated && <Demo>Demo reviews, invented</Demo>}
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
          {rated && <>{limit('Teaching rating', 'minRating', (n) => `Rated ${n} or higher`, [3.5, 4, 4.5])}
          {limit('Difficulty', 'maxDifficulty', (n) => `Difficulty ${n} or lower`, [2.5, 3, 3.5])}
          {limit('Workload', 'maxHours', (n) => `Up to ${n} hours a week`, [4, 6, 8])}</>}
          {narrowed && <button type="button" className="btn plain" onClick={() => set({ ...NO_FILTERS, text: f.text })}>Clear filters</button>}
        </div>
      </div>
      <div className="between prof-count">
        <p role="status"><span className="strong">{plural(total, 'professor')}</span>{f.text.trim() && <span className="soft"> for "{f.text.trim()}"</span>}</p>
        <Menu className="btn plain" label={`Sort: ${SORTS[sort]}`} trigger={<><Icon as={ArrowUpDown} />{SORTS[sort]}</>}>
          {sorts.map((k) => <button key={k} type="button" role="menuitemradio" aria-checked={k === sort} onClick={() => go({ tab: k === 'you' ? undefined : k }, true)}><span className="grow">{SORTS[k]}</span>{k === sort && <Icon as={Check} />}</button>)}
        </Menu>
      </div>

      {!!total && <div className={`prof-row prof-heads${rated ? '' : ' bare'}`} aria-hidden="true"><span /><span>Professor</span><span>In {term.name}</span>{rated ? <><span>Teaching</span><span>Difficulty</span><span>Workload</span></> : <span>Ratings</span>}</div>}
      {groups.map((g, i) => <div key={g.title ?? i}>
        {g.title && <div className="prof-group"><h2>{g.title}</h2>{g.why && <p className="small soft">{g.why}</p>}</div>}
        <ul className="list" aria-label={g.title ?? 'Professors'}>{g.rows.map((r) => <ProfRow key={r.who.id} row={r} picked={picked.includes(r.who.id)} full={picked.length >= MOST} flip={() => flip(r.who.id)} />)}</ul>
      </div>)}
      {!total && <Empty title={f.text.trim() ? `No professor matches "${f.text.trim()}"${narrowed ? ' with these filters' : ''}` : 'No professor passes every filter'}>
        <p>{hidden.length ? 'Lifting one filter brings some back.' : narrowed ? 'Clear the filters to see everyone again.' : 'Try a surname, a course code or a department.'}</p>
        {!hidden.length && <button type="button" className="btn" onClick={() => go({ f: undefined }, true)}>Show all professors</button>}
      </Empty>}
      {!!hidden.length && <p className="prof-hidden small soft">Left out: {hidden.slice(0, 4).map((h) => <button key={h.why} type="button" className="pill" onClick={() => set(h.off)}>{h.count} {h.why}<span className="strong">Show</span></button>)}</p>}
      {sort !== 'you' && sort !== 'name' && !!total && <p className="small soft">With fewer reviews behind it, an average counts for less in this order. The numbers shown are plain averages.</p>}
    </section>

    {!!picked.length && <div className="prof-tray" role="region" aria-label="Compare professors">
      <p><span className="strong">{picked.map((id) => surname(profOf(uni, id)!)).join(', ')}</span> <span className="soft">{picked.length === 1 ? 'Pick one or two more to compare' : picked.length === MOST ? 'That is the most you can compare' : 'You can add one more'}</span></p>
      <button type="button" className="btn plain" onClick={() => setPicked([])}>Clear</button>
      <button type="button" className="btn primary" disabled={picked.length < 2} onClick={() => compare(picked)}><Icon as={GitCompareArrows} />Compare {picked.length}</button>
    </div>}
  </div>
}

function ProfRow({ row: { who, now, summary: s }, picked, full, flip }: { row: Row; picked: boolean; full: boolean; flip: () => void }) {
  const { uni, route, term, go } = useUni()
  const tags = s && !s.few ? s.tags.filter((t) => t.count >= 3).slice(0, 2).map((t) => t.tag.toLowerCase()) : []
  return <li className={`item hoverable prof-row${route.prof === who.id ? ' open' : ''}${hasReviews(uni) ? '' : ' bare'}`}>
    <label className="prof-pick"><input type="checkbox" checked={picked} disabled={full && !picked} onChange={flip} /><span className="sr">Compare {who.name}</span></label>
    <div className="prof-who">
      <button type="button" className="prof-open" onClick={() => go({ prof: who.id })}>{who.name}</button>
      <span className="small soft">{who.dept}{!!tags.length && <span className="prof-tags">. Often mentioned: {tags.join(', ')}</span>}</span>
    </div>
    <div className="prof-now small">
      {now.slice(0, 3).map((c) => <button key={c} type="button" className="prof-code" onClick={() => go({ course: c, prof: undefined })}><span className="sr">Open </span>{c}</button>)}
      {now.length > 3 && <span className="soft">+{now.length - 3}<span className="sr"> more</span></span>}
      {!now.length && <span className="soft">Not teaching<span className="sr"> in {term.name}</span></span>}
    </div>
    <div className="prof-score"><ProfScore id={who.id} /></div>
    {s && <div className="prof-num small"><span className="prof-label">Difficulty </span><b className="nums">{s.difficulty.toFixed(1)}</b> <span className="soft">{difficultyWord(s.difficulty)}</span></div>}
    {s && <div className="prof-num small"><span className="prof-label">Workload </span>{s.hours === null ? <span className="soft">Unknown</span> : <><b className="nums">{Math.round(s.hours)}</b> <span className="soft">hours a week</span></>}</div>}
  </li>
}

/** Starts from the decision a student has to make, not from a directory. */
function Choices({ compare }: { compare: (ids: string[]) => void }) {
  const { uni, term, ctx, go } = useUni()
  const list = choices(ctx)
  if (!list.length) return null
  return <section className="section" aria-labelledby="prof-choices">
    <header><h2 id="prof-choices">You have a choice of professor in {term.name}</h2></header>
    <ul className="list">{list.map(({ code, ids, why }) => <li key={code} className="item prof-pair">
      <div className="prof-pair-course"><button type="button" className="prof-code strong" onClick={() => go({ course: code, prof: undefined })}>{code}</button><p className="clip">{courseOf(uni, code)!.title}</p><p className="small soft">{why}</p></div>
      <ul className="prof-pair-who">{ids.slice(0, MOST).map((id) => <li key={id}><button type="button" className="link prof-link" onClick={() => go({ prof: id })}>{profOf(uni, id)!.name}</button><ProfScore id={id} /></li>)}</ul>
      <button type="button" className="btn" onClick={() => compare(ids.slice(0, MOST))}><Icon as={GitCompareArrows} />Compare<span className="sr"> professors for {code}</span></button>
    </li>)}</ul>
  </section>
}
