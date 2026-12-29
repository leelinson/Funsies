'use client'
import { Panel } from './kit'
import { AddCourse, SaveCourse, SectionPicker } from './parts'
import { courseOf, useUni } from './store'

export function CoursePanel({ code }: { code: string }) {
  const { uni, go } = useUni()
  const course = courseOf(uni, code)
  const close = () => go({ course: undefined }, true)
  if (!course) return <Panel title={code} label={code} onClose={close}><p>This course is not in the catalogue.</p></Panel>
  return <Panel title={course.code} label={course.code} onClose={close} actions={<SaveCourse code={code} />} footer={<AddCourse course={course} primary />}>
    <h1>{course.title}</h1><p>{course.about}</p><SectionPicker course={course} />
  </Panel>
}
