import { expect, test } from 'vitest'
import { universities } from '../src/data'
import { hue, sampleProfile } from '../src/ui/store'

test('a subject keeps its colour and a second planned course gets another tone', () => {
  const uoft = universities.find((u) => u.id === 'uoft')!
  const plan = (...codes: string[]) => ({ ...sampleProfile(uoft), plan: codes.map((code) => ({ code, term: 'w27', sections: [] })) })
  expect(hue(plan(), 'ECO364H1')).toBe(hue(plan(), 'ECON-UA 1'))
  expect(hue(plan(), 'ECO364H1')).not.toBe(hue(plan(), 'PSY100H1'))
  expect(hue(plan('ECO364H1', 'ECO375H1'), 'ECO364H1')).toBe('h0')
  expect(hue(plan('ECO364H1', 'ECO375H1'), 'ECO375H1')).toBe('h0 t1')
  expect(hue(plan(), 'ZZZ100H1')).toMatch(/^h[0-8]$/)
})
