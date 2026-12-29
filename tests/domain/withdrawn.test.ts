import { expect, it } from 'vitest'
import { universities } from '../../src/data'
import { parseHistory } from '../../src/domain/history'

it('flags withdrawn and failed courses instead of quietly crediting them', () => {
  const [uoft, nyu] = universities
  for (const mark of ['W', 'NCR', 'WDR', 'F', 'withdrawn']) expect(parseHistory(uoft, `ECO101H1 ${mark}`)[0].issue).toMatch(/failed or withdrawn/)
  expect(parseHistory(nyu, 'ECON-UA 1 W')[0].issue).toMatch(/failed or withdrawn/)
  expect(parseHistory(nyu, 'ECON-UA 1 F')[0]).toMatchObject({ grade: 'F', issue: undefined })
})
