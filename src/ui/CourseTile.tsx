'use client'
import { CalendarX, CircleHelp } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Found } from '../domain/discover'
import { components, when } from '../domain/timetable'
import type { Day, Section } from '../domain/types'
import { FitTag, Tag } from './kit'
import { AddCourse, SaveCourse } from './parts'
import { timesOf } from './exploreFacts'
import { credits, hue, useUni } from './store'
import './CourseTile.css'

/** When a course meets, drawn on its cover. The words are under the title. */
const Pattern = ({ sections }: { sections: Section[] }) => {
  const at = (min: number) => `${Math.max(0, Math.min(100, ((min - 480) / 840) * 100))}%`
  return <div className="tile-week" aria-hidden="true">{([1, 2, 3, 4, 5] as Day[]).map((d) => <span key={d}>
    {sections.flatMap((s) => (Array.isArray(s.meetings) ? s.meetings.filter((m) => m.day === d).map((m) => <i key={s.id + m.start} style={{ top: at(m.start), bottom: `calc(100% - ${at(m.end)})` }} />) : []))}
  </span>)}{[...'MTWTF'].map((d, i) => <b key={i}>{d}</b>)}</div>
}

/** The coloured top of a course: its code, and when it meets when that is known. */
export const Cover = ({ code, sections }: { code: string; sections: Section[] }) => (
  <div className={`tile-cover${sections.length ? '' : ' bare'}`}><span className="code">{code}</span>{sections.length > 0 && <Pattern sections={sections} />}</div>
)

/** One course to consider: when it meets, what it is, why it is here and what stands in the way. */
export function CourseTile({ found, className = '', actions, ...rest }: { found: Found; className?: string; actions?: ReactNode } & React.HTMLAttributes<HTMLLIElement>) {
  const { uni, profile, term, route, ctx, go } = useUni()
  const { course, fit, fitTimes, reasons } = found
  const { code } = course
  const { mine, set } = timesOf(ctx, found)
  const main = set.find((s) => s.comp === components(uni, code, term.id)[0]) ?? set[0]
  const why = reasons.filter((r) => !/^(Fits|Your) /.test(r))
  const on = route.course === code || undefined
  return <li className={`tile ${hue(profile, code)} ${className}`} data-on={on} {...rest}>
    <Cover code={code} sections={set} />
    <div className="tile-save"><SaveCourse code={code} /></div>
    <div className="tile-text">
      <h3><button type="button" className="tile-open" aria-current={on} onClick={() => go({ course: code, prof: undefined })}>{course.title}</button></h3>
      <p className="soft small">{credits(uni, course.credits)}{main && `, ${when(main)}`}</p>
      <p className="tile-about small">{course.about}</p>
      {why.length > 0 && <p className="tile-why">{why[0]}</p>}
      <div className="tile-fit"><FitTag fit={fit} />
        {mine ? <Tag tone="good">In your timetable</Tag> : fitTimes.state === 'clash' ? <Tag tone="bad" icon={CalendarX}>Conflict</Tag> : fitTimes.state === 'unknown' ? <Tag tone="warn" icon={CircleHelp}>Times not announced</Tag> : fitTimes.state === 'fits' && (fitTimes.text.startsWith('Fits, but') ? <Tag tone="warn">Fits, but full</Tag> : <Tag tone="good">Fits your week</Tag>)}</div>
    </div>
    <div className="tile-do"><AddCourse course={course} />{actions}</div>
  </li>
}
