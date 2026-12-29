import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'
import { universities } from '../src/data'
import type { Planned, Profile, UniversityId } from '../src/domain/types'
import { sampleProfile } from '../src/ui/store'

export { universities }

const planned = (code: string, ...codes: string[]): Planned => ({ code, term: 'w27', sections: codes.map((c) => `${code}-w27-${c}`) })
/** Two UofT courses whose lectures overlap. The first has another lecture that fits. */
export const CLASH = [planned('LAT101H1', 'LEC0101'), planned('CSC258H1', 'LEC0101', 'PRA5101')]

/** Opens a screen as the sample student, skipping onboarding. `more` overrides parts of the profile. */
export async function start(page: Page, id: UniversityId, query: string, more: Partial<Profile> = {}) {
  const profile = { ...sampleProfile(universities.find((u) => u.id === id)!), ...more }
  await page.addInitScript(([uni, p]) => {
    localStorage.setItem('pathway:user', 'student@example.com')
    if (!localStorage.getItem('pathway:v2')) localStorage.setItem('pathway:v2', JSON.stringify({ v: 2, uni, profiles: { [uni as string]: p } }))
  }, [id, profile] as const)
  await page.goto(`/?${query}`)
  await expect(page.locator('.shell')).toBeVisible()
}

/** No WCAG A or AA problems and nothing wider than the window. `under` names controls a floating tray covers until the student scrolls. */
export async function healthy(page: Page, under?: string) {
  // From the top, because axe also reports controls that merely sit under the sticky bar while scrolled.
  await page.evaluate(() => scrollTo(0, 0))
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))))
  const axe = new AxeBuilder({ page })
  if (under) axe.exclude(under)
  const { violations } = await axe.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} (${n.failureSummary})`).join(' | ')}`)).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
}

/** Logs in on the page that stands before the app. */
export async function login(page: Page, email = 'student@example.com') {
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
}

/** Switches a tab by its group and visible words. */
export const tab = (page: Page, group: string | RegExp, name: string | RegExp) => page.getByRole('navigation', { name: group }).getByRole('button', { name }).click()
