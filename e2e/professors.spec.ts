import { expect, test, type Locator, type Page } from '@playwright/test'
import { healthy, start, universities } from './helpers'

/** A course two people teach, one of its teachers with a taught course, and someone without reviews. */
const PEOPLE = {
  uoft: { course: 'MTX223H1', a: 'Abenaa Oseiwick', b: 'Callum Wrenfield', ids: 'osei,wrenn', sections: ['LEC0101', 'LEC0201'], none: 'Yusra Nadirkhan', noneId: 'nadir' },
  nyu: { course: 'FINC-UX 2', a: 'Rosalind Delmarsh', b: 'Kaveh Mirzalune', ids: 'delma,mirza', sections: ['LEC 001', 'LEC 002'], none: 'Noor Garroway', noneId: 'garro' },
}

for (const uni of universities)
  for (const [width, scheme] of [[1440, 'light'], [390, 'dark'], [1440, 'dark'], [390, 'light']] as const) {
    const p = PEOPLE[uni.id]
    const name = `${uni.id} at ${width} ${scheme}`
    test.describe(name, () => {
      test.use({ viewport: { width, height: 850 }, colorScheme: scheme })
      let errors: string[]
      test.beforeEach(({ page }, info) => {
        // Without published reviews the screens link out instead, which the tests ending in 'elsewhere' cover.
        test.skip(info.title.endsWith('elsewhere') === uni.reviews.length > 0)
        errors = []; page.on('pageerror', (e) => errors.push(e.message))
      })
      test.afterEach(() => { expect(errors).toEqual([]) })

      test('search, compare, choose a section, and see it in the plan', async ({ page }) => {
        await start(page, uni.id, 'view=professors')
        await healthy(page)
        await page.getByRole('searchbox').fill(p.course)
        await expect(page.getByRole('status').filter({ hasText: 'professor' })).toContainText(p.course)
        for (const who of [p.a, p.b]) await page.getByRole('checkbox', { name: `Compare ${who}` }).check()
        await healthy(page)
        await page.getByRole('button', { name: 'Compare 2' }).click()
        const modal = page.getByRole('dialog', { name: 'Compare professors' })
        await expect(modal.getByRole('columnheader')).toHaveCount(2)
        await expect(modal).toContainText('Main differences')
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
        await expect(page.locator('.panel')).toContainText('What students say')
        await healthy(page)
        await page.goBack()
        await expect(modal).toBeVisible()
      })

      test('write, edit and delete a review', async ({ page }) => {
        const [id] = p.ids.split(',')
        await start(page, uni.id, `view=professors&prof=${id}`)
        const panel = page.locator('.panel')
        const average = await panel.locator('.score').first().innerText()
        await panel.getByRole('button', { name: 'Write a review' }).click()
        const form = page.getByRole('dialog', { name: 'Write a review' })
        await form.getByRole('button', { name: 'Preview' }).click()
        await expect(form.getByText('Rate the teaching')).toBeVisible()
        await healthy(page)
        for (const field of ['Course', 'Term']) await form.getByRole('combobox', { name: field }).selectOption({ index: 1 })
        await form.getByRole('radio', { name: '2 Weak' }).check({ force: true })
        await form.getByRole('radio', { name: '4 Hard' }).check({ force: true })
        await form.getByRole('radio', { name: 'No', exact: true }).check()
        await form.getByRole('textbox').first().fill('Start the problem sets early.')
        // Closing by accident keeps the draft.
        await page.keyboard.press('Escape')
        await expect(form).toHaveCount(0)
        await panel.getByRole('button', { name: 'Write a review' }).click()
        await expect(form.getByRole('textbox').first()).toHaveValue('Start the problem sets early.')
        await form.getByRole('button', { name: 'Preview' }).click()
        await expect(form).toContainText('Nobody else can see it')
        await healthy(page)
        await form.getByRole('button', { name: 'Save review' }).click()
        const mine = panel.getByRole('article', { name: /^Your review/ })
        await expect(mine).toContainText('Start the problem sets early.')
        expect(await panel.locator('.score').first().innerText()).toBe(average)
        await healthy(page)
        await page.reload()
        await mine.getByRole('button', { name: /^Edit/ }).click()
        const edit = page.getByRole('dialog', { name: 'Edit your review' })
        await edit.getByRole('radio', { name: '4 Good' }).check({ force: true })
        await edit.getByRole('button', { name: 'Preview' }).click()
        await edit.getByRole('button', { name: 'Save changes' }).click()
        await expect(mine).toContainText('Teaching 4 of 5')
        await expect(mine).toHaveCount(1)
        await mine.getByRole('button', { name: /^Delete/ }).click()
        await expect(mine).toHaveCount(0)
        await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
        await expect(mine).toHaveCount(1)
      })

      test('empty states, filters and unranked people', async ({ page }) => {
        await start(page, uni.id, `view=professors&prof=${p.noneId}`)
        await expect(page.locator('.panel')).toContainText('No reviews yet')
        await healthy(page)
        await page.keyboard.press('Escape')
        await expect(page.locator('.panel')).toHaveCount(0)
        await page.getByRole('button', { name: /^Sort/ }).click()
        await page.getByRole('menuitemradio', { name: 'Highest rated teaching' }).click()
        await expect(page.getByRole('list', { name: 'Not ranked: no reviews yet' })).toContainText(p.none)
        await healthy(page)
        await page.getByRole('searchbox').fill('zzzz')
        await expect(page.getByRole('heading', { name: /No professor matches/ })).toBeVisible()
        await healthy(page)
        await page.getByRole('button', { name: 'Show all professors' }).click()
        await expect(page.getByText(`${uni.instructors.length} professors`)).toBeVisible()
      })

      test('without published reviews, every screen links to ratings elsewhere', async ({ page }) => {
        const { name } = uni.instructors.find((i) => i.id === p.ids.split(',')[0])!
        const link = (within: Page | Locator) => within.getByRole('link', { name: `Rate My Professors for ${name}` })
        const address = new RegExp(`^https://www\\.ratemyprofessors\\.com/search/professors/\\d+\\?q=.*${encodeURIComponent(name.split(' ').at(-1)!)}`)
        await start(page, uni.id, 'view=professors')
        await expect(page.getByRole('button', { name: 'Teaching rating' })).toHaveCount(0)
        await page.getByRole('searchbox').fill(p.course)
        await expect(link(page.getByRole('list', { name: 'Professors' }))).toHaveAttribute('href', address)
        await healthy(page)
        for (const query of [`view=professors&prof=${p.ids.split(',')[0]}`, `view=professors&compare=profs:${p.ids}`, `view=explore&course=${encodeURIComponent(p.course)}`]) {
          await page.goto(`/?${query}`)
          await expect(link(page.getByRole('dialog').or(page.locator('.panel')).first()).first()).toHaveAttribute('href', address)
          await expect(page.getByText(/demo (review|rating)/i)).toHaveCount(0)
          await expect(page.getByText('No reviews yet')).toHaveCount(0)
          await healthy(page)
        }
        for (const query of ['view=home', 'view=explore', 'view=saved', 'view=timetable']) {
          await page.goto(`/?${query}`)
          await expect(page.getByText(/demo (review|rating|teaching)/i)).toHaveCount(0)
          await healthy(page)
        }
      })
    })
  }

test('a new student at 320px, by keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await start(page, 'uoft', 'view=professors', { degree: null, programs: [], attempts: [], saved: [], complete: false })
  await healthy(page)
  await page.getByRole('searchbox').fill('vargason')
  await page.getByRole('button', { name: 'Odalys Vargason' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.panel')).toContainText('Vargason')
  await healthy(page)
  await page.goto('/?view=professors&compare=profs:birch,varga,okafo')
  await expect(page.getByRole('columnheader')).toHaveCount(3)
  await healthy(page)
})
