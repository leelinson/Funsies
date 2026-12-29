'use client'
import { Modal } from './kit'
import { useUni } from './store'

export function CompareCourses({ codes }: { codes: string[] }) {
  const { go } = useUni()
  return <Modal title="Compare" label="Compare" width={960} onClose={() => go({ compare: undefined }, true)}><p>{codes.join(', ')}</p></Modal>
}
