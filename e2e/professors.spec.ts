import { expect, test, type Locator, type Page } from '@playwright/test'
import { healthy, start, tab, universities } from './helpers'

/** A course two people teach. */
const p = { course: 'ECO375H1', a: 'Max Tabord-Meehan', b: 'Yuanyuan Wan', ids: 'max-tabord-meehan,yuanyuan-wan', sections: ['LEC0101', 'LEC0201'] }

const RATED = /\breviews\b|\brated\b|difficulty/i

for (const uni of universities.filter((u) => u.id === 'uoft'))
  for (const [width, scheme] of [[1440, 'light'], [390, 'dark'], [1440, 'dark'], [390, 'light']] as const) {
    const name = `${uni.id} at ${width} ${scheme}`
    test.describe(name, () => {
      test.use({ viewport: { width, height: 850 }, colorScheme: scheme })
      let errors: string[]
      test.beforeEach(({ page }) => { errors = []; page.on('pageerror', (e) => errors.push(e.message)) })
      test.afterEach(() => { expect(errors).toEqual([]) })

      test('search, compare, choose a section, and see it in the plan', async ({ page }) => {
        await start(page, uni.id, 'view=professors')
        await healthy(page)
        await tab(page, 'Professors', 'Everyone')
        await healthy(page)
        await page.getByRole('searchbox').fill(p.course)
        await expect(page.getByRole('status').filter({ hasText: 'professor' })).toContainText(p.course)
        for (const who of [p.a, p.b]) await page.getByRole('checkbox', { name: `Compare ${who}` }).check()
        await healthy(page)
        await page.getByRole('button', { name: 'Compare 2' }).click()
        const modal = page.getByRole('dialog', { name: 'Compare Professors' })
        await expect(modal.getByRole('columnheader')).toHaveCount(2)
        await healthy(page)
        for (const code of p.sections) {
          await modal.getByRole('button', { name: `Choose ${p.course} ${code}` }).click()
          await expect(modal.getByRole('button', { name: `Chosen ${p.course} ${code}` })).toBeVisible()
          await expect(page.locator('.toast')).toContainText(`${p.course} ${code}`)
        }
        const saved = await page.evaluate((id) => JSON.parse(localStorage.getItem('pathway:v2')!).profiles[id].plan, uni.id)
        expect(saved).toHaveLength(1)
        await healthy(page)
        // The profile opens from the comparison, and Back returns to it.
        await modal.getByRole('button', { name: p.a, exact: true }).click()
        await tab(page, `About ${p.a}`, 'Courses Taught')
        await expect(page.locator('.panel .prof-history')).toBeVisible()
        await healthy(page)
        await page.goBack()
        await expect(modal).toBeVisible()
      })

      test('a search with no match says so', async ({ page }) => {
        await start(page, uni.id, 'view=professors')
        await tab(page, 'Professors', 'Everyone')
        await page.getByRole('searchbox').fill('zzzz')
        await expect(page.getByRole('heading', { name: /No Professor Matches/ })).toBeVisible()
        await healthy(page)
        await page.getByRole('button', { name: 'Show all professors' }).click()
        await tab(page, 'Professors', 'Everyone')
        await expect(page.getByText(`${uni.instructors.length} professors`)).toBeVisible()
      })

      test('ratings are a link on every screen, never a number', async ({ page }) => {
        const { name } = uni.instructors.find((i) => i.id === p.ids.split(',')[0])!
        const link = (within: Page | Locator) => within.getByRole('link', { name: `Rate My Professors for ${name}` })
        const address = new RegExp(`^https://www\\.ratemyprofessors\\.com/search/professors/\\d+\\?q=.*${encodeURIComponent(name.split(' ').at(-1)!)}`)
        await start(page, uni.id, 'view=professors')
        await tab(page, 'Professors', 'Everyone')
        await page.getByRole('searchbox').fill(p.course)
        await expect(link(page.getByRole('list', { name: 'Professors' }))).toHaveAttribute('href', address)
        await healthy(page)
        for (const query of [`view=professors&prof=${p.ids.split(',')[0]}`, `view=professors&compare=profs:${p.ids}`, `view=explore&course=${encodeURIComponent(p.course)}`]) {
          await page.goto(`/?${query}`)
          if (query.startsWith('view=explore')) await tab(page, `About ${p.course}`, 'Professors')
          await expect(link(page.getByRole('dialog').or(page.locator('.panel')).first()).first()).toHaveAttribute('href', address)
          await expect(page.getByText(RATED)).toHaveCount(0)
          await healthy(page)
        }
        for (const query of ['view=home', 'view=explore', 'view=saved', 'view=timetable']) {
          await page.goto(`/?${query}`)
          await expect(page.getByText(RATED)).toHaveCount(0)
          await healthy(page)
        }
      })
    })
  }

for (const width of [1440, 390, 320])
  test(`nyu says which professors are missing at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 })
    await start(page, 'nyu', 'view=professors')
    await expect(page.getByRole('main')).toContainText('Computer science and journalism only')
    await healthy(page)
  })

test('a new student at 320px, by keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await start(page, 'uoft', 'view=professors', { degree: null, programs: [], attempts: [], saved: [], complete: false })
  await healthy(page)
  await page.getByRole('searchbox').fill('heblich')
  await page.getByRole('button', { name: 'Stephan Heblich' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.panel')).toContainText('Heblich')
  await healthy(page)
  await page.goto('/?view=professors&compare=profs:stephan-heblich,derek-thiele,peter-morrow')
  await expect(page.getByRole('columnheader')).toHaveCount(3)
  await healthy(page)
})

test('Purdue names who teaches in every department', async ({ page }) => {
  await start(page, 'purdue', 'view=professors')
  await expect(page.getByRole('heading', { name: 'Professors', exact: true })).toBeVisible()
  await expect(page.getByRole('main')).not.toContainText('Pathway knows who teaches')
})
