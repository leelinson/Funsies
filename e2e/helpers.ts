import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'
import { universities } from '../src/data'
import type { Profile, UniversityId } from '../src/domain/types'
import { sampleProfile } from '../src/ui/store'

export { universities }

/** Opens a screen as the sample student, skipping onboarding. `more` overrides parts of the profile. */
export async function start(page: Page, id: UniversityId, query: string, more: Partial<Profile> = {}) {
  const profile = { ...sampleProfile(universities.find((u) => u.id === id)!), ...more }
  await page.addInitScript(([uni, p]) => {
    if (!localStorage.getItem('pathway:v2')) localStorage.setItem('pathway:v2', JSON.stringify({ v: 2, uni, profiles: { [uni as string]: p } }))
  }, [id, profile] as const)
  await page.goto(`/?${query}`)
  await expect(page.locator('.shell')).toBeVisible()
}

/** No WCAG A or AA problems and nothing wider than the window. */
export async function healthy(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))))
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} (${n.failureSummary})`).join(' | ')}`)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
}
