'use client'
import { universities } from '../data'
import { sampleProfile, useStore } from './store'

export function Landing(_: { flipTheme: () => void }) {
  const { enter, open } = useStore()
  return <main className="page"><h1>Your degree. Without the guesswork.</h1>
    {universities.map((u) => <button key={u.id} type="button" className="btn" onClick={() => { enter(u.id, sampleProfile(u)); open('overview') }}>Try {u.name}</button>)}
  </main>
}
