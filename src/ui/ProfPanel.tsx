'use client'
import { Panel } from './kit'
import { profOf, useUni } from './store'

export function ProfPanel({ id }: { id: string }) {
  const { uni, go } = useUni()
  const name = profOf(uni, id)?.name ?? 'Professor'
  return <Panel title={name} label={name} onClose={() => go({ prof: undefined }, true)}>{null}</Panel>
}
