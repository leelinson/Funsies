import { expect, test, type Page } from '@playwright/test'
import { CLASH, healthy, start, tab, universities } from './helpers'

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
    const label = { uoft: 'Upper-level economics', nyu: 'Policy electives', purdue: 'Humanities' }[uni.id]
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
    await expect(panel.getByRole('region', { name: 'Does it work for you?' })).toBeVisible()
    await healthy(page)
    for (const name of ['Professors', 'More', 'Times', 'About']) {
      await tab(page, `About ${course.code}`, name)
      await healthy(page)
    }
    await panel.getByRole('button', { name: `Add ${course.code} to ${term}`, exact: true }).click()
    await expect(page.locator('.toast')).toContainText(label)
    await expect(panel).toContainText('Counted in your degree')
    await tab(page, `About ${course.code}`, 'Times')
    await expect(panel.getByRole('radio', { checked: true }).first()).toBeVisible()
    await healthy(page)
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    // A requirement that is now covered leaves the list.
    await expect(need.locator('small', { hasText: before! })).toHaveCount(0)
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
    await page.getByRole('button', { name: /hidden/ }).click()
    await page.getByRole('button', { name: /^Has prerequisites/ }).click()
    await expect(chip(page, 'No prerequisites')).toHaveCount(0)

    for (const i of [0, 1]) await rows(page).nth(i).getByRole('button', { name: /^Compare / }).click()
    await healthy(page, '.row-do')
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
    await expect(page.locator('.panel').getByRole('region', { name: 'Does it work for you?' })).toBeVisible()
    expect(errors).toEqual([])
  })
}

for (const uni of universities) for (const width of [1440, 390])
  test(`${uni.id} ${width}: sections are tried in the week and added once`, async ({ page }) => {
    const errors = await setup(page, width, 'light')
    const [code, first, second] = { uoft: ['ECO375H1', '', 'LEC0201'], nyu: ['PSYCH-UA 32', 'Section 001 and Section 002', 'Section 003'], purdue: ['MA 35100', '', '127'] }[uni.id]
    await start(page, uni.id, 'view=explore', { saved: [] })
    await field(page).fill(code)
    const row = rows(page).filter({ hasText: code }).first()
    const plan = () => page.evaluate((id) => JSON.parse(localStorage.getItem('pathway:v2')!).profiles[id].plan, uni.id)
    const ghost = page.locator('.explore-week .wk-class.ghost')
    await row.getByRole('button', { name: `of ${code}` }).click()
    await healthy(page)
    if (width > 1000 && first) await expect(page.locator('.explore-week')).toContainText(`Trying ${code} ${first}`)
    if (uni.id === 'nyu') await row.getByLabel(/^Also needs a/).selectOption({ index: 1 })
    else await row.getByRole('radio', { name: new RegExp(second) }).check()
    if (width > 1000) await expect(ghost.filter({ hasText: second })).not.toHaveCount(0)
    expect(await plan()).toEqual([])
    await row.getByRole('button', { name: 'Cancel' }).click()
    await expect(row.locator('.looking')).toHaveCount(0)
    await page.mouse.move(0, 0)
    // Typing something else ends the trial too.
    await row.getByRole('button', { name: `of ${code}` }).click()
    await field(page).fill(code.slice(0, -1))
    await expect(page.locator('.looking')).toHaveCount(0)
    await field(page).fill(code)
    await row.getByRole('button', { name: `of ${code}` }).click()
    await row.getByRole('button', { name: `Add to ${uni.terms[0].name}`, exact: true }).click()
    await expect(page.locator('.toast')).toContainText(`${code} added`)
    const [entry, ...more] = await plan()
    expect(more).toEqual([])
    expect(entry).toMatchObject({ code })
    expect(entry.sections).toHaveLength(uni.id === 'nyu' ? 2 : 1)
    if (width > 1000) await expect(page.locator('.explore-week .wk-class:not(.ghost)', { hasText: code })).not.toHaveCount(0)

    await page.getByRole('button', { name: 'Cards' }).click()
    await expect(page.locator('.tile').first()).toBeVisible()
    await healthy(page)
    expect(errors).toEqual([])
  })

for (const uni of universities) {
  test(`${uni.id}: new student, nothing found, and 320px`, async ({ page }) => {
    await setup(page, 320, 'light')
    await start(page, uni.id, 'view=explore', { degree: null, programs: [], attempts: [], saved: [], complete: false })
    await expect(page.getByRole('button', { name: 'Add your degree' })).toBeVisible()
    await healthy(page)
    await field(page).fill('qqqqzz')
    await expect(page.getByRole('heading', { name: 'No matches' })).toBeVisible()
    await healthy(page)
    await page.getByRole('button', { name: 'Show all courses' }).click()
    await expect(field(page)).toHaveValue('')
    await expect(rows(page).first()).toBeVisible()
    await tab(page, 'Courses by what you can do with them', /^Not this term/)
    await expect(rows(page).first()).toBeVisible()
    await healthy(page)
  })

  // The journeys below use UofT's courses and professors.
  if (uni.id !== 'uoft') continue

  test(`${uni.id}: a professor opens over the course and gives the place back`, async ({ page }) => {
    await setup(page, 1440, 'light')
    const code = uni.sections.find((s) => s.term === uni.terms[0].id && s.instructor && s.status === 'open')!.course
    await start(page, uni.id, `view=explore&course=${encodeURIComponent(code)}`)
    await tab(page, `About ${code}`, 'Professors')
    const link = page.locator('.course-prof').first().getByRole('button')
    await link.click()
    await expect(page.locator('.course')).toHaveCount(0)
    await page.goBack()
    await expect(page.locator('.course')).toBeVisible()
    await expect(link).toBeVisible()
  })

  test(`${uni.id}: a conflict offers sections that fit`, async ({ page }) => {
    await setup(page, 1440, 'light')
    await start(page, uni.id, `view=explore&course=${CLASH[0].code}`, {
      plan: [CLASH[0]], blocks: [{ id: 'b', label: 'Work', days: [1], start: 660, end: 780 }],
    })
    await expect(page.locator('.course')).toContainText('overlaps your timetable')
    await healthy(page)
    await tab(page, `About ${CLASH[0].code}`, 'Times')
    await healthy(page)
    await page.locator('.course-swap').first().click()
    await expect(page.locator('.toast')).toContainText('moved to')
    await tab(page, `About ${CLASH[0].code}`, 'About')
    await expect(page.locator('.course')).toContainText('In your')
    await expect(page.locator('.course')).not.toContainText('overlaps your timetable')
  })
}

test('courses keep their room before a degree is chosen', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 850 })
  await start(page, 'purdue', 'view=explore', { degree: null, programs: [], attempts: [] })
  expect((await rows(page).first().boundingBox())!.width).toBeGreaterThan(400)
})
