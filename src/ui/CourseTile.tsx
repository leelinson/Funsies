'use client'
import { CalendarX, ChevronDown, CircleHelp, GraduationCap } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Found } from '../domain/discover'
import { components, siblings, when } from '../domain/timetable'
import type { Day, Section } from '../domain/types'
import { FitTag, Hours, Icon, Tag } from './kit'
import { AddCourse, SaveCourse } from './parts'
import { timesOf } from './exploreFacts'
import { credits, hue, plural, useUni } from './store'
import './CourseTile.css'

/** When a course meets, drawn on its cover. The words are under the title. */
const Pattern = ({ sections }: { sections: Section[] }) => {
  const at = (min: number) => `${Math.max(0, Math.min(100, ((min - 480) / 840) * 100))}%`
  return <div className="tile-week" aria-hidden="true"><Hours from={480} to={1320} />{([1, 2, 3, 4, 5] as Day[]).map((d) => <span key={d}>
    {sections.flatMap((s) => (Array.isArray(s.meetings) ? s.meetings.filter((m) => m.day === d).map((m) => <i key={s.id + m.start} style={{ top: at(m.start), bottom: `calc(100% - ${at(m.end)})` }} />) : []))}
  </span>)}<b />{[...'MTWTF'].map((d, i) => <b key={i}>{d}</b>)}</div>
}

/** The coloured top of a course: its code, and when it meets when that is known. */
export const Cover = ({ code, sections }: { code: string; sections: Section[] }) => (
  <div className={`tile-cover${sections.length ? '' : ' bare'}`}><span className="code">{code}</span>{sections.length > 0 && <Pattern sections={sections} />}</div>
)

/** What stands in the way of a course, or the one piece of good news when nothing does. */
function Status({ found }: { found: Found }) {
  const { ctx } = useUni()
  const { fit, fitTimes } = found
  const { mine } = timesOf(ctx, found)
  const trouble = mine ? null : fitTimes.state === 'clash' ? <Tag tone="bad" icon={CalendarX}>Conflict</Tag>
    : fitTimes.state === 'unknown' ? <Tag tone="warn" icon={CircleHelp}>No times yet</Tag>
    : fitTimes.state === 'fits' && fitTimes.text.startsWith('Fits, but') ? <Tag tone="warn">Full</Tag> : null
  return <>{fit.status !== 'eligible' && <FitTag fit={fit} />}{fit.status !== 'taken' && trouble}
    {fit.status === 'eligible' && !trouble && (mine ? <Tag tone="good">In your week</Tag> : fitTimes.state === 'fits' ? <Tag tone="good">Fits your week</Tag> : <FitTag fit={fit} />)}</>
}
/** Every course in a list already chosen by requirement has the same one, so there only a screen reader needs it. */
const Helps = ({ found: { helping }, forReq }: { found: Found; forReq?: string | null }) => helping[0] && <span className={helping[0].key === forReq ? 'sr' : 'tile-why'}><Icon as={GraduationCap} size={14} /><span><span className="sr">Counts toward </span>{helping[0].req.label}</span></span>
const Title = ({ found: { course } }: { found: Found }) => {
  const { route, go } = useUni()
  return <h3><button type="button" className="tile-open" aria-current={route.course === course.code || undefined} onClick={() => go({ course: course.code, prof: undefined })}>{course.title}</button></h3>
}
type Props = { found: Found; forReq?: string | null; className?: string; actions?: ReactNode } & React.HTMLAttributes<HTMLLIElement>

/** One course as a picture of its week. */
export function CourseTile({ found, forReq, className = '', actions, ...rest }: Props) {
  const { uni, profile, term, route, ctx } = useUni()
  const { course } = found
  const { set } = timesOf(ctx, found)
  const main = set.find((s) => s.comp === components(uni, course.code, term.id)[0]) ?? set[0]
  return <li className={`tile ${hue(profile, course.code)} ${className}`} data-on={route.course === course.code || undefined} {...rest}>
    <Cover code={course.code} sections={set} />
    <div className="tile-save"><SaveCourse code={course.code} /></div>
    <div className="tile-text">
      <Title found={found} />
      <p className="soft small">{main ? when(main) : credits(uni, course.credits)}</p>
      <Helps found={found} forReq={forReq} />
      <div className="tile-fit"><Status found={found} /></div>
    </div>
    <div className="tile-do"><AddCourse course={course} />{actions}</div>
  </li>
}

/** One course on one or two lines, the default wherever courses are chosen. `look` opens its sections in place, under the row. */
export function CourseRow({ found, forReq, className = '', actions, look, children, ...rest }: Props & { look?: { open: boolean; flip: () => void } }) {
  const { uni, profile, term, route } = useUni()
  const { course } = found
  const all = siblings(uni, course.code, term.id).filter((s) => s.status !== 'cancelled')
  const n = all.filter((s) => s.comp === all[0].comp).length
  const count = plural(n, 'section')
  return <li className={`row-course ${hue(profile, course.code)} ${className}`} data-on={route.course === course.code || look?.open || undefined} {...rest}>
    <div className="row-main">
      <span className="chip-code code">{course.code}</span>
      <Title found={found} />
      <span className="row-credits soft small">{credits(uni, course.credits)}</span>
      <div className="row-facts small">
        {n > 0 && (look ? <button type="button" className="row-look" aria-expanded={look.open} onClick={look.flip}>{count}<span className="sr"> of {course.code}</span><Icon as={ChevronDown} size={14} /></button> : <span className="soft">{count}</span>)}
        <Helps found={found} forReq={forReq} /><Status found={found} /></div>
      <div className="row-do">{actions}<SaveCourse code={course.code} /><AddCourse course={course} /></div>
    </div>
    {children}
  </li>
}
