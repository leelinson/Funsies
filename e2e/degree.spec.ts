import { expect, test, type Page } from '@playwright/test'
import { healthy, start, universities } from './helpers'

const P = (code: string, term: string) => ({ code, term, sections: [] })
/** A planned course that needs `first`, a course to move between two terms, a program to try and an open requirement. */
const CASES = {
  uoft: { blocked: P('PSY372H1', 'f28'), first: 'PSY260H1', drag: 'HPS110H1', from: 'Winter 2027', to: 'Fall 2027', program: 'Computer science minor', req: 'Upper-level economics' },
  nyu: { blocked: P('ANTH-UA 109', 'f28'), first: 'ANTH-UA 2', drag: 'ANTH-UA 116', from: 'Spring 2027', to: 'Fall 2027', program: 'Computer science minor', req: 'Core B, social science' },
  purdue: { blocked: P('CS 35400', 'f28'), first: 'CS 25200', drag: 'PHIL 11000', from: 'Spring 2027', to: 'Fall 2027', program: 'Core mathematics major', req: 'Linear algebra' },
} as const
const term = (page: Page, name: string) => page.getByRole('region', { name, exact: true })

for (const uni of universities) for (const [width, scheme] of [[1440, 'light'], [390, 'dark'], [1440, 'dark'], [390, 'light']] as const) {
  const c = CASES[uni.id]
  /** Phones show one academic year at a time. */
  const year = async (page: Page, name: string) => {
    const from = Number(name.split(' ')[1]) - (name.startsWith('Fall') ? 0 : 1)
    if (width < 768) await page.getByRole('button', { name: `${from} to ${from + 1}` }).click()
  }
  const open = async (page: Page, query: string, more = {}) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setViewportSize({ width, height: 850 })
    await page.emulateMedia({ colorScheme: scheme })
    await start(page, uni.id, `view=degree${query}`, more)
    return errors
  }

  test(`${uni.id} requirement to course to updated degree at ${width} ${scheme}`, async ({ page }) => {
    const errors = await open(page, '')
    const row = page.getByRole('button', { name: new RegExp(`^${c.req} Status: outstanding`) })
    if (await row.getAttribute('aria-expanded') === 'false') await row.click()
    await expect(page.getByRole('heading', { name: 'Courses That Would Count' })).not.toHaveCount(0)
    await healthy(page)
    const total = page.getByRole('region', { name: 'Credits toward your degree' })
    const before = await total.innerText()
    await page.locator('.degree-option .split .btn').first().click()
    await expect(page.locator('.toast')).toContainText('added to')
    await expect(total).not.toHaveText(before)
    await page.getByRole('button', { name: 'By course' }).click()
    await expect(page.getByRole('heading', { name: 'Planned' })).toBeVisible()
    await healthy(page)
    await page.getByRole('button', { name: 'Still to do' }).click()
    await page.getByRole('button', { name: /^Find courses for/ }).last().click()
    await expect(page).toHaveURL(/view=explore&f=req-/)
    expect(errors).toEqual([])
  })

  test(`${uni.id} roadmap: move, fix and add at ${width} ${scheme}`, async ({ page }) => {
    const errors = await open(page, '&tab=roadmap', { plan: [P(c.drag, uni.terms[0].id), c.blocked], saved: [] })
    await healthy(page)
    if (width > 767) {
      // Moves in steps like a hand would, so the terms can react before the drop.
      await term(page, c.from).locator('.degree-chip').hover({ position: { x: 6, y: 30 } })
      await page.mouse.down()
      await page.mouse.move(700, 500, { steps: 4 })
      await term(page, c.to).getByRole('heading').hover()
      await expect(term(page, c.to)).toContainText(`Drop to move ${c.drag} here`)
      await page.mouse.up()
    }
    else {
      const more = page.getByRole('button', { name: `Move or remove ${c.drag}` })
      await more.evaluate((b) => scrollBy(0, b.getBoundingClientRect().bottom - innerHeight + 70))
      await more.click()
      const box = (await page.locator('.menu:popover-open').boundingBox())!
      expect(box.y + box.height).toBeLessThanOrEqual(850)
      await healthy(page)
      await page.locator('.menu:popover-open').getByRole('button', { name: new RegExp(`^${c.to}`) }).click()
    }
    await year(page, c.to)
    await expect(term(page, c.to)).toContainText(c.drag)
    await year(page, c.from)
    await expect(term(page, c.from)).not.toContainText(c.drag)
    await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
    await expect(term(page, c.from)).toContainText(c.drag)

    const problem = page.getByRole('heading', { name: '1 Problem to Sort Out' })
    await expect(problem).toBeVisible()
    if (width < 768) await problem.click()
    await healthy(page)
    await page.getByRole('button', { name: new RegExp(`^Add ${c.first} to`) }).click()
    await expect(page.getByRole('heading', { name: 'to Sort Out' })).toHaveCount(0)

    await year(page, c.to)
    await page.getByRole('button', { name: `Add course to ${c.to}` }).click()
    const dialog = page.getByRole('dialog')
    await healthy(page)
    await dialog.getByRole('searchbox').fill('zzzz')
    await expect(dialog).toContainText('No Course Matches That')
    await dialog.getByRole('searchbox').fill('')
    await dialog.locator('.degree-pick .btn').first().click()
    await expect(dialog.locator('.degree-pick .btn').first()).toHaveText(/Added/)
    await dialog.getByRole('button', { name: 'Done' }).click()
    await expect(term(page, c.to).locator('.degree-chip')).toHaveCount(1)
    await page.getByRole('button', { name: 'Fewer credits a term' }).click()
    await healthy(page)
    expect(errors).toEqual([])
  })

  test(`${uni.id} compare plans at ${width} ${scheme}`, async ({ page }) => {
    const errors = await open(page, '&tab=scenarios')
    await healthy(page)
    await page.getByRole('button', { name: /^Try it with / }).first().click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Search programs').fill(c.program)
    await dialog.getByRole('checkbox', { name: c.program }).first().check()
    await healthy(page)
    await dialog.getByLabel('Plan name').fill('Main plan')
    await dialog.getByRole('button', { name: 'Create plan' }).click()
    await expect(dialog).toContainText('already have a plan with this name')
    await dialog.getByLabel('Plan name').fill('With computing')
    await dialog.getByRole('button', { name: 'Create plan' }).click()
    await expect(page.getByRole('heading', { name: 'Your Plans Side by Side' })).toBeVisible()
    const current = page.locator('.page-head').getByRole('button')
    await expect(current).toHaveText('With computing')
    await expect(page.locator('.degree-compare, .degree-stacked').filter({ hasText: c.program })).toHaveCount(1)
    await healthy(page)
    await page.getByRole('button', { name: 'Open Main plan instead' }).click()
    await expect(current).toHaveText('Main plan')
    await page.getByRole('button', { name: 'Options for With computing' }).click()
    await page.locator('.menu:popover-open').getByRole('button', { name: 'Delete plan' }).click()
    await expect(page.getByRole('heading', { name: 'One Plan So Far' })).toBeVisible()
    await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
    await expect(page.getByRole('heading', { name: 'Your Plans Side by Side' })).toBeVisible()
    expect(errors).toEqual([])
  })
}

for (const uni of universities) test(`${uni.id} works before a degree is chosen, down to 320px`, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await start(page, uni.id, 'view=degree', { degree: null, programs: [], attempts: [], saved: [], complete: false })
  await expect(page.getByRole('button', { name: 'Choose your degree' })).toBeVisible()
  await healthy(page)
  for (const tab of [/^Roadmap/, /^Compare Plans/]) {
    await page.getByRole('navigation', { name: 'My Degree' }).getByRole('button', { name: tab }).click()
    await healthy(page)
  }
})
