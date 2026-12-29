import { expect, test } from '@playwright/test'
import { CLASH, healthy, start, tab, universities } from './helpers'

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
        await expect(page.getByRole('heading', { level: 1 })).toContainText('You Could Finish in')
        await healthy(page)
        // A faster pace moves the estimate.
        const finish = await page.getByRole('heading', { level: 1 }).textContent()
        await page.getByRole('button', { name: /Change pace/ }).click()
        await page.getByRole('menuitemradio').first().click()
        await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(finish!)
        // Adding a suggestion keeps the list still and fills the week.
        const next = page.getByRole('region', { name: `Good Courses for ${term}` })
        const first = next.locator('.overview-course').first()
        const code = (await first.locator('.code').textContent())!
        await first.getByRole('button', { name: `Add ${code} to ${term}`, exact: true }).click()
        await expect(page.locator('.toast')).toContainText(`${code} added`)
        await expect(first.getByRole('button', { name: `${code} is planned for ${term}. Change` })).toBeVisible()
        await tab(page, 'Overview', 'Week')
        await expect(page.getByRole('region', { name: `Your ${term} Week` })).toContainText(code)
        await healthy(page)
        // The course is now a block in the degree, and opens from there.
        const wall = page.getByRole('figure', { name: 'Your degree, term by term' })
        await wall.getByRole('button', { name: new RegExp(`^${code} .*, planned$`) }).click()
        await expect(page).toHaveURL(/course=/)
        await page.goBack()
        await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
        await expect(page.getByRole('region', { name: `Your ${term} Week` })).toContainText('Nothing planned yet')
        // Every outstanding requirement opens its courses.
        await tab(page, 'Overview', /^Still Needed/)
        await healthy(page)
        await page.getByRole('region', { name: 'What You Still Need' }).locator('.overview-need').first().click()
        await expect(page).toHaveURL(/view=explore.*f=req-/)
      })

      if (uni.id === 'uoft') test('an overlap is explained and fixed in one step', async ({ page }) => {
        await start(page, uni.id, 'view=overview', { plan: CLASH })
        await tab(page, 'Overview', /^To Fix/)
        const issues = page.getByRole('region', { name: 'Worth Sorting Out' })
        const row = issues.getByRole('listitem').filter({ hasText: 'overlaps' })
        await expect(row).toHaveCount(1)
        await healthy(page)
        await row.getByRole('button', { name: /^Switch/ }).click()
        await expect(page.locator('.toast')).toContainText('switched to')
        await expect(page.locator('.overview-issue').filter({ hasText: 'overlaps' })).toHaveCount(0)
      })

      test('a new student is shown where to begin', async ({ page }) => {
        await start(page, uni.id, 'view=overview', { degree: null, programs: [], attempts: [], saved: [], complete: false })
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('What Do You Study?')
        await healthy(page)
        await page.getByRole('button', { name: 'Explore a demo plan' }).click()
        await expect(page.getByRole('heading', { level: 1 })).toContainText('You Could Finish in')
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
        await expect(page.getByRole('heading', { name: 'No Saved Courses Yet' })).toBeVisible()
        await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
        await healthy(page)
      })
    })

test('nothing scrolls sideways at 320', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await start(page, 'uoft', 'view=overview', { plan: CLASH })
  await healthy(page)
  for (const name of [/^To Fix/, /^Still Needed/, 'Week']) {
    await tab(page, 'Overview', name)
    await healthy(page)
  }
  await page.goto('/?view=saved')
  await healthy(page)
})
