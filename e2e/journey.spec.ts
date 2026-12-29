import { expect, test } from '@playwright/test'
import { healthy, login, tab, universities } from './helpers'

const PLAN = {
  uoft: { need: 'Upper-level economics', code: 'ECO375H1', other: 'ECO364H1', first: 'Max Tabord-Meehan', second: 'Yuanyuan Wan' },
  /** No professors for most of NYU, so a course is added without comparing them. */
  nyu: { need: 'Intermediate microeconomics', code: 'ECON-UA 10', other: 'ECON-UA 11', first: null, second: null },
  purdue: { need: 'Linear algebra', code: 'MA 35100', other: 'MA 26500', first: 'Jakayla R Robbins', second: 'Takumi Murayama' },
}

/** The product promise, start to finish, without leaving the app or reloading it. */
for (const uni of universities) for (const [width, scheme] of [[1440, 'light'], [390, 'dark']] as const)
  test(`${uni.id} ${width}: from a requirement to an updated degree`, async ({ page }) => {
    test.setTimeout(60_000)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setViewportSize({ width, height: 850 })
    await page.emulateMedia({ colorScheme: scheme })
    const { need, code, other, first, second } = PLAN[uni.id]
    const term = uni.terms[0].name
    const wide = width > 767
    const nav = (name: string) => page.getByRole('navigation', { name: 'Main' }).locator('visible=true').getByRole('button', { name, exact: true }).click()
    const course = uni.courses.find((c) => c.code === code)!

    await page.goto('/')
    await page.getByRole('button', { name: uni.name, exact: true }).first().click()
    await page.getByRole('button', { name: 'Explore a demo plan' }).first().click()
    await login(page)

    // Dashboard: an outstanding requirement leads to courses for it.
    await expect(page.getByRole('heading', { level: 1 })).toContainText('You Could Finish in')
    await tab(page, 'Overview', /^Still Needed/)
    await page.getByRole('button', { name: new RegExp(`^${need}`) }).first().click()
    await expect(page.getByRole('button', { name: `Remove filter: Counts toward ${need}` })).toBeVisible()

    // Compare two of them, then open the better one.
    const more = page.getByRole('button', { name: /^Show \d+ more$/ }).first()
    if (await more.isVisible()) await more.click()
    const row = (c: string) => page.locator('.explore-row', { hasText: c }).first()
    await row(code).getByRole('button', { name: /compar/i }).click()
    await row(other).getByRole('button', { name: /compar/i }).click()
    await page.locator('.explore-tray').getByRole('button', { name: 'Compare', exact: true }).click()
    const dialog = page.locator('dialog[open]').last()
    await expect(dialog).toContainText(first ?? 'Not in Pathway')
    await healthy(page)
    await dialog.getByRole('button', { name: 'Close' }).click()
    await row(code).getByRole('button', { name: course.title }).click()

    const panel = page.locator('.panel')
    if (first) {
      // Compare who teaches it and choose a section from the comparison.
      await tab(page, `About ${code}`, 'Times')
      await panel.getByRole('button', { name: 'Compare professors' }).first().click()
      await expect(dialog).toContainText(second)
      await healthy(page)
      const lecture = uni.sections.find((s) => s.course === code && s.term === uni.terms[0].id && uni.instructors.find((i) => i.name === first)!.id === s.instructor)!
      await dialog.getByRole('button', { name: `Choose ${code} ${lecture.code}` }).click()
      await expect(page.locator('.toast')).toContainText(`${code} ${lecture.code}`)
      await expect(page.locator('.toast')).toContainText(need)
      await dialog.getByRole('button', { name: 'Close' }).click()
      await expect(panel.getByRole('radio', { name: new RegExp(lecture.code) })).toBeChecked()
    } else {
      await panel.getByRole('button', { name: `Add ${code} to ${term}`, exact: true }).click()
      await expect(page.locator('.toast')).toContainText(need)
    }
    await page.keyboard.press('Escape')

    // It is in the timetable, and the degree counts it.
    await nav('Timetable')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${term} timetable`)
    await expect(page.locator('#main')).toContainText(code)
    await healthy(page)
    await nav(wide ? 'My Degree' : 'Degree')
    await page.getByRole('button', { name: 'By course' }).click()
    await expect(page.locator('#main')).toContainText(code)
    await healthy(page)
    await page.getByRole('button', { name: 'Roadmap' }).click()
    const cell = page.getByRole('region', { name: term, exact: true })
    await expect(cell).toContainText(code)
    await healthy(page)

    // Taking it out updates everything, and Undo brings it back.
    await cell.getByRole('button', { name: `Move or remove ${code}` }).click()
    await page.getByRole('button', { name: 'Remove from plan' }).click()
    await expect(cell).not.toContainText(code)
    await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
    await expect(cell).toContainText(code)

    // Time away moves the estimate.
    if (!wide) await page.getByRole('button', { name: '2027 to 2028' }).click()
    const later = page.getByRole('region', { name: uni.terms.find((t) => t.season === 'fall')!.name, exact: true })
    await later.getByRole('button', { name: /^Time away/ }).click()
    await expect(later).toContainText('Time away')
    // A row scrolled partly under the top bar would count as a small target.
    await page.evaluate(() => scrollTo(0, 0))
    await healthy(page)
    expect(errors).toEqual([])
  })
