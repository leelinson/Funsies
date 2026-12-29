import { expect, test } from '@playwright/test'
import { components, sets, swaps } from '../src/domain/timetable'
import type { Planned, University } from '../src/domain/types'
import { auditOf, sampleProfile } from '../src/ui/store'
import { healthy, start, universities } from './helpers'

/** Two overlapping courses in the first term, one of which has a clean alternative. */
function clashing(uni: University): Planned[] {
  const term = uni.terms[0]
  const all = uni.courses.filter((c) => components(uni, c.code, term.id).length)
    .flatMap((c) => [...sets(uni, c.code, term.id, (s) => s.status === 'open' && Array.isArray(s.meetings))].map((list): Planned => ({ code: c.code, term: term.id, sections: list.map((s) => s.id) })))
  for (const a of all) for (const b of all) {
    if (a.code >= b.code) continue
    const profile = { ...sampleProfile(uni), plan: [a, b] }
    const ctx = { uni, profile, term, audit: auditOf(uni, profile) }
    const times = [a, b].map((p) => p.sections.flatMap((id) => uni.sections.find((s) => s.id === id)!.meetings as { day: number; start: number; end: number }[]))
    if (times[0].some((m) => times[1].some((n) => m.day === n.day && m.start < n.end && n.start < m.end)) && swaps(ctx, a.code).length) return [a, b]
  }
  throw new Error('No overlap in the sample data')
}

for (const uni of universities)
  for (const [width, scheme] of [[1440, 'light'], [390, 'dark'], [1440, 'dark'], [390, 'light']] as const)
    test.describe(`${uni.id} at ${width} ${scheme}`, () => {
      const errors: string[] = []
      test.beforeEach(async ({ page }) => {
        errors.length = 0
        page.on('pageerror', (e) => errors.push(e.message))
        await page.setViewportSize({ width, height: 850 })
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      })
      test.afterEach(() => expect(errors).toEqual([]))
      const term = uni.terms[0].name

      test('dashboard answers and leads to courses', async ({ page }) => {
        await start(page, uni.id, 'view=overview')
        await expect(page.getByRole('heading', { level: 1 })).toContainText('You could finish in')
        await healthy(page)
        // A faster pace moves the estimate.
        const finish = await page.getByRole('heading', { level: 1 }).textContent()
        await page.getByRole('button', { name: /Change pace/ }).click()
        await page.getByRole('menuitemradio').first().click()
        await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(finish!)
        // Adding a suggestion keeps the list still and fills the week.
        const next = page.getByRole('region', { name: `Good courses for ${term}` })
        const first = next.locator('.overview-course').first()
        const code = (await first.locator('.code').textContent())!
        await first.getByRole('button', { name: `Add ${code} to ${term}`, exact: true }).click()
        await expect(page.locator('.toast')).toContainText(`${code} added`)
        await expect(first.getByRole('button', { name: `${code} is planned for ${term}. Change` })).toBeVisible()
        await expect(page.getByRole('region', { name: `Your ${term} week` })).toContainText(code)
        await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
        await expect(page.getByRole('region', { name: `Your ${term} week` })).toContainText('Nothing planned yet')
        // Every outstanding requirement opens its courses.
        await page.getByRole('region', { name: 'What you still need' }).locator('.overview-need').first().click()
        await expect(page).toHaveURL(/view=explore.*f=req-/)
      })

      test('an overlap is explained and fixed in one step', async ({ page }) => {
        await start(page, uni.id, 'view=overview', { plan: clashing(uni) })
        const issues = page.getByRole('region', { name: 'Worth sorting out' })
        const row = issues.getByRole('listitem').filter({ hasText: 'overlaps' })
        await expect(row).toHaveCount(1)
        await healthy(page)
        await row.getByRole('button', { name: /^Switch/ }).click()
        await expect(page.locator('.toast')).toContainText('switched to')
        await expect(page.locator('.overview-issue').filter({ hasText: 'overlaps' })).toHaveCount(0)
      })

      test('a new student is shown where to begin', async ({ page }) => {
        await start(page, uni.id, 'view=overview', { degree: null, programs: [], attempts: [], saved: [], complete: false })
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tell Pathway what you study')
        await healthy(page)
        await page.getByRole('button', { name: 'Try a sample student' }).click()
        await expect(page.getByRole('heading', { level: 1 })).toContainText('You could finish in')
      })

      test('saved courses compare, remove and empty', async ({ page }) => {
        await start(page, uni.id, 'view=saved')
        const compare = page.getByRole('button', { name: /^Compare/ })
        await expect(compare).toBeDisabled()
        const [a, b, c] = uni.sample.saved
        for (const code of [a, b]) await page.getByRole('checkbox', { name: `Select ${code} to compare` }).check()
        await healthy(page)
        await page.getByRole('main').getByRole('button', { name: 'Compare 2 courses' }).click()
        await expect(page).toHaveURL((url) => url.searchParams.get('compare') === `courses:${a},${b}`)
        await page.keyboard.press('Escape')
        for (const code of [a, b, c]) await page.getByRole('main').getByRole('button', { name: `Remove ${code} from saved` }).press('Enter')
        await expect(page.getByRole('heading', { name: 'No saved courses yet' })).toBeVisible()
        await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
        await healthy(page)
      })
    })

test('nothing scrolls sideways at 320', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await start(page, 'nyu', 'view=overview', { plan: clashing(universities.find((u) => u.id === 'nyu')!) })
  await healthy(page)
  await page.goto('/?view=saved')
  await healthy(page)
})
