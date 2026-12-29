import { expect, test, type Page } from '@playwright/test'
import { healthy, start, universities } from './helpers'

const SIZES = [[1440, 'light'], [390, 'dark'], [1440, 'dark'], [390, 'light']] as const
const setup = async (page: Page, width: number, scheme: 'light' | 'dark') => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewportSize({ width, height: 850 })
  await page.emulateMedia({ colorScheme: scheme })
  return errors
}
const field = (page: Page) => page.getByRole('textbox', { name: 'Describe the course you want' })
const chip = (page: Page, label: string) => page.getByRole('button', { name: `Remove filter: ${label}` })
const rows = (page: Page) => page.locator('.explore-row')

for (const uni of universities) for (const [width, scheme] of SIZES) {
  const term = uni.terms[0].name
  test(`${uni.id} ${width} ${scheme}: requirement to course to section to degree`, async ({ page }) => {
    const errors = await setup(page, width, scheme)
    await start(page, uni.id, 'view=explore')
    await healthy(page)
    const label = uni.id === 'uoft' ? 'Upper-level economics' : 'Economics electives'
    const need = page.locator('.explore-need', { hasText: label })
    const before = await need.locator('small').textContent()
    await need.click()
    await expect(chip(page, `Counts toward ${label}`)).toBeVisible()
    await expect(rows(page).first()).toContainText(`Counts toward ${label}`)
    await healthy(page)

    const title = (await rows(page).first().locator('h3').textContent())!
    const course = uni.courses.find((c) => c.title === title)!
    await rows(page).first().getByRole('button', { name: title }).click()
    const panel = page.locator('.panel')
    await expect(panel).toContainText('Does it work for you?')
    await healthy(page)
    await panel.getByRole('button', { name: `Add ${course.code} to ${term}`, exact: true }).click()
    await expect(page.locator('.toast')).toContainText(label)
    await expect(panel).toContainText('Counted in your degree')
    await expect(panel.getByRole('radio', { checked: true }).first()).toBeVisible()
    await healthy(page)
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect(need.locator('small')).not.toHaveText(before!)
    expect(errors).toEqual([])
  })

  test(`${uni.id} ${width} ${scheme}: sentence, filters and comparison`, async ({ page }) => {
    const errors = await setup(page, width, scheme)
    await start(page, uni.id, 'view=explore')
    await field(page).fill('economics with no friday classes')
    await expect(chip(page, 'Economics')).toBeVisible()
    await healthy(page)
    await chip(page, 'No Friday classes').click()
    await expect(chip(page, 'No Friday classes')).toHaveCount(0)
    await expect(chip(page, 'Economics')).toBeVisible()
    await page.reload()
    await expect(chip(page, 'Economics')).toBeVisible()

    if (width < 768) await page.getByRole('button', { name: /^Filters/ }).click()
    else await page.getByRole('button', { name: 'Level', exact: true }).click()
    await page.getByRole('checkbox', { name: 'No prerequisites' }).check()
    await healthy(page)
    if (width < 768) await page.getByRole('button', { name: /^Show \d+ course/ }).click()
    else await page.keyboard.press('Escape')
    await expect(chip(page, 'No prerequisites')).toBeVisible()
    await page.getByRole('button', { name: /left out/ }).click()
    await page.getByRole('button', { name: /^Has prerequisites/ }).click()
    await expect(chip(page, 'No prerequisites')).toHaveCount(0)

    for (const i of [0, 1]) await rows(page).nth(i).getByRole('button', { name: /^Compare / }).click()
    await healthy(page)
    await page.locator('.explore-tray').getByRole('button', { name: 'Compare', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Compare courses' })
    await expect(dialog.locator('.versus').first().getByRole('columnheader')).toHaveCount(2)
    await expect(dialog.locator('.versus-name').first()).toBeVisible()
    await healthy(page)
    await dialog.getByRole('button', { name: 'Add a course' }).click()
    await dialog.getByPlaceholder('Code, topic or professor').fill('statistics')
    await dialog.locator('.menu button').first().click()
    await expect(dialog.locator('.versus').first().getByRole('columnheader')).toHaveCount(3)
    await healthy(page)
    await dialog.getByRole('button', { name: /from the comparison/ }).last().click()
    await expect(dialog.locator('.versus').first().getByRole('columnheader')).toHaveCount(2)
    await dialog.locator('.versus-name').first().click()
    await expect(page.locator('.panel')).toContainText('Does it work for you?')
    expect(errors).toEqual([])
  })
}

for (const uni of universities) {
  test(`${uni.id}: new student, nothing found, and 320px`, async ({ page }) => {
    await setup(page, 320, 'light')
    await start(page, uni.id, 'view=explore', { degree: null, programs: [], attempts: [], saved: [], complete: false })
    await expect(page.getByRole('button', { name: 'Add your degree' })).toBeVisible()
    await healthy(page)
    await field(page).fill('qqqqzz')
    await expect(page.getByRole('heading', { name: 'No course matches all of that' })).toBeVisible()
    await healthy(page)
    await page.getByRole('button', { name: 'Show every course' }).click()
    await expect(field(page)).toHaveValue('')
    await expect(rows(page).first()).toBeVisible()
  })

  test(`${uni.id}: a professor opens over the course and gives the place back`, async ({ page }) => {
    await setup(page, 1440, 'light')
    const code = uni.sections.find((s) => s.term === uni.terms[0].id && s.instructor && s.status === 'open')!.course
    await start(page, uni.id, `view=explore&course=${encodeURIComponent(code)}`)
    const body = page.locator('.panel .layer-body')
    const link = page.locator('.course-prof').first().getByRole('button')
    await link.scrollIntoViewIfNeeded()
    const top = await body.evaluate((e) => e.scrollTop)
    expect(top).toBeGreaterThan(0)
    await link.click()
    await expect(page.locator('.course')).toHaveCount(0)
    await page.goBack()
    await expect(page.locator('.course')).toBeVisible()
    expect(Math.abs((await body.evaluate((e) => e.scrollTop)) - top)).toBeLessThan(5)
  })

  test(`${uni.id}: a conflict offers sections that fit`, async ({ page }) => {
    await setup(page, 1440, 'light')
    const term = uni.terms[0].id
    // A course with two lecture times, the first of which is covered by a commitment.
    const lecs = Map.groupBy(uni.sections.filter((s) => s.term === term && s.comp === 'LEC' && Array.isArray(s.meetings) && s.status === 'open'), (s) => s.course)
    const [code, [first]] = [...lecs].find(([c, l]) => l.length > 1 && new Set(uni.sections.filter((s) => s.course === c && s.term === term).map((s) => s.comp)).size === 1)!
    const m = (first.meetings as { day: 1; start: number; end: number }[])[0]
    await start(page, uni.id, `view=explore&course=${encodeURIComponent(code)}`, {
      plan: [{ code, term, sections: [first.id] }], blocks: [{ id: 'b', label: 'Work', days: [m.day], start: m.start, end: m.end }],
    })
    await expect(page.locator('.course')).toContainText('overlaps your timetable')
    await healthy(page)
    await page.locator('.course-swap').first().click()
    await expect(page.locator('.toast')).toContainText('moved to')
    await expect(page.locator('.course')).not.toContainText('overlaps your timetable')
  })
}
