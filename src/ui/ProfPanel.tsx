'use client'
import { ArrowLeft, CalendarHeart, GitCompareArrows } from 'lucide-react'
import { Empty, Icon, IconButton, Panel, Tip } from './kit'
import { Face, RatingsLink } from './parts'
import { teaches } from './ProfessorsFind'
import { TeachingNow } from './ProfessorsParts'
import { hue, profOf, useUni } from './store'

export function ProfPanel({ id }: { id: string }) {
  const { uni, profile, term, route, go, change } = useUni()
  const who = profOf(uni, id)
  const close = () => go({ prof: undefined }, true)
  if (!who) return <Panel title="Professor" label="Professor" onClose={close}><Empty title="We can't find this professor"><p>The link may be old, or from the other university.</p><button type="button" className="btn" onClick={() => go({ prof: undefined, view: 'professors' })}>See all professors</button></Empty></Panel>

  const liked = profile.prefs.instructors.includes(id)
  const history = [
    ...uni.terms.filter((t) => t.published).map((t) => ({ term: t.name, codes: [...new Set(teaches(uni, id, t.id).map((x) => x.course))], next: true })).filter((t) => t.codes.length).reverse(),
    ...[...new Set(Object.values(who.taught).flat())].sort((a, b) => order(b) - order(a)).map((t) => ({ term: t, codes: Object.keys(who.taught).filter((c) => who.taught[c].includes(t)), next: false })).filter((h) => !uni.terms.some((t) => t.published && t.name === h.term)),
  ]
  // Others teaching the same courses this term are who a student would weigh up.
  const mine = new Set(teaches(uni, id, term.id).map((x) => x.course))
  const rivals = [...new Set(uni.sections.filter((x) => x.term === term.id && x.status !== 'cancelled' && mine.has(x.course) && x.instructor && x.instructor !== id).map((x) => x.instructor!))]

  return <Panel title={who.name} label={who.name} onClose={close}
    back={route.course && <IconButton icon={ArrowLeft} label={`Back to ${route.course}`} onClick={close} />}
    footer={<>
      <button type="button" className="btn primary" onClick={() => go({ compare: `profs:${[id, ...rivals].slice(0, 3)}` })}><Icon as={GitCompareArrows} />Compare</button>
      <Tip text="Generated timetables try to use sections with professors you prefer."><button type="button" className="btn" aria-pressed={liked}
        onClick={() => change((p) => ({ ...p, prefs: { ...p.prefs, instructors: liked ? p.prefs.instructors.filter((x) => x !== id) : [...p.prefs.instructors, id] } }), liked ? `${who.name} is no longer preferred` : `Timetables will prefer ${who.name}`)}><Icon as={CalendarHeart} />{liked ? 'Preferred' : 'Prefer'}</button></Tip>
    </>}>
    <header className="row prof-top"><Face big name={who.name} code={[...mine][0]} /><div><p className="course-title">{who.name}</p><p className="soft">{[who.title, who.dept].filter(Boolean).join(', ')}</p></div></header>

    <section className="section"><h2>In {term.name}</h2><TeachingNow id={id} /></section>

    <section className="section"><h2>Courses taught</h2>
      {history.length ? <dl className="prof-history">{history.map((h) => <div key={h.term}><dt>{h.term}{h.next && <span className="soft"> (scheduled)</span>}</dt><dd>{h.codes.map((c) => <button key={c} type="button" className={`prof-code chip-code ${hue(profile, c)}`} onClick={() => go({ course: c, prof: undefined })}>{c}</button>)}</dd></div>)}</dl> : <p className="soft">No teaching on record yet.</p>}
    </section>

    <section className="section"><h2>Ratings</h2>
      <RatingsLink uni={uni} name={who.name} />
      <p className="small soft">Searches their site for this name at {uni.short}. Check the department, because people can share a name.</p>
    </section>
  </Panel>
}

const SEASONS = ['January', 'Winter', 'Spring', 'Summer', 'Fall']
const order = (term: string) => { const [season, year] = term.split(' '); return Number(year) * 10 + SEASONS.indexOf(season) }
