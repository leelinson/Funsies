import { expect, test, type Page } from '@playwright/test'
import type { UniversityId } from '../src/domain/types'
import { CLASH, healthy, start, tab, universities } from './helpers'

const stored = (page: Page, id: UniversityId) => page.evaluate((u) => JSON.parse(localStorage.getItem('pathway:v2')!).profiles[u], id)
const TEXT = 'LAT101H1 LEC0101 overlaps CSC258H1 LEC0101'

for (const uni of universities.filter((u) => u.id === 'uoft'))
  for (const [width, scheme] of [[1440, 'light'], [1440, 'dark'], [390, 'light'], [390, 'dark']] as const) {
    const open = async (page: Page, query: string, more = {}) => {
      await page.setViewportSize({ width, height: 850 })
      await page.emulateMedia({ colorScheme: scheme })
      await start(page, uni.id, query, more)
    }

    test(`${uni.id} plans a week from nothing at ${width} ${scheme}`, async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      const term = uni.terms[0].name
      const code = uni.sample.saved[0]
      await open(page, 'view=timetable')
      await healthy(page)
      await tab(page, 'Beside your week', 'Ideas')
      await healthy(page)
      await page.locator('.timetable-rail').getByRole('button', { name: `Add ${code} to ${term}`, exact: true }).click()
      await expect(page.locator('.toast')).toContainText(`${code} added`)
      await expect(page.locator('.wk-class').first()).toBeVisible()

      // The class opens beside the week with its professor and other sections.
      await page.locator('.wk-class').first().click()
      const panel = page.locator('.panel')
      await expect(panel).toContainText('Rate My Professors')
      await expect(panel).toContainText('Fits your timetable')
      await healthy(page)
      const before = (await stored(page, uni.id)).plan[0].sections
      await panel.getByRole('radio', { checked: false }).first().click()
      expect((await stored(page, uni.id)).plan[0].sections).not.toEqual(before)
      await expect(page.locator('.toast')).toContainText('chosen')

      // A professor opened on top closes first.
      await panel.locator('#timetable-teacher button').click()
      await expect(page).toHaveURL(/prof=/)
      await page.keyboard.press('Escape')
      await expect(page).not.toHaveURL(/prof=/)
      await expect(panel).toHaveCount(1)
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)

      // Commitments have a form as well as drawing.
      await tab(page, 'Beside your week', 'Commitments')
      await page.getByRole('button', { name: 'Block off time' }).click()
      const form = page.getByRole('dialog', { name: 'Block Off Time' })
      await form.getByRole('textbox').fill('Work')
      await form.getByRole('button', { name: 'Block this time' }).click()
      await expect(form.getByRole('alert')).toHaveText('Pick at least one day.')
      await healthy(page)
      await form.getByRole('button', { name: 'Fri', exact: true }).click()
      await form.getByRole('button', { name: 'Block this time' }).click()
      await expect(form).toHaveCount(0)
      expect((await stored(page, uni.id)).blocks).toMatchObject([{ label: 'Work', days: [5] }])

      await page.getByRole('button', { name: 'List', exact: true }).click()
      await expect(page.getByRole('region', { name: 'Friday' })).toContainText('Work')
      await healthy(page)
      expect(errors).toEqual([])
    })

    test(`${uni.id} settles a conflict, compares, saves and exports at ${width} ${scheme}`, async ({ page }) => {
      await open(page, 'view=timetable', { plan: CLASH })
      const trouble = page.locator('.timetable-trouble').first()
      await expect(trouble).toContainText(TEXT)
      await healthy(page)
      await trouble.getByRole('button').first().click()
      await expect(page.locator('.timetable-trouble')).toHaveCount(0)
      await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
      await expect(trouble).toContainText(TEXT)

      await page.getByRole('button', { name: 'Compare Timetables', exact: true }).click()
      await expect(page.getByRole('row', { name: /Your timetable now/ })).toContainText('overlap')
      await healthy(page)
      const use = page.locator('.timetable-table').getByRole('button', { name: /^Use / }).first()
      const name = (await use.textContent())!.replace('Use ', '')
      await use.click()
      await expect(page.getByRole('row').filter({ hasText: 'In use' })).toContainText(name)

      await page.getByRole('button', { name: /^Saved timetables/ }).click()
      await page.getByRole('button', { name: 'Save this timetable' }).click()
      await page.getByRole('textbox', { name: 'Name' }).fill('Short week')
      await healthy(page)
      await page.getByRole('button', { name: 'Save timetable', exact: true }).click()
      await expect(page.getByRole('row', { name: /Short week/ })).toBeVisible()
      const kept = (await stored(page, uni.id)).plan

      // Preferences rework the options straight away.
      if (width < 768) await page.getByText('Preferences and Commitments').click()
      await page.getByRole('group', { name: 'Days off' }).getByRole('button', { name: 'Fri', exact: true }).click()
      expect((await stored(page, uni.id)).prefs.daysOff).toEqual([5])

      // Change the week, then come back to the saved one.
      await page.getByRole('button', { name: 'My Week' }).click()
      await page.locator('.timetable-open').first().click()
      await page.locator('.panel').getByRole('button', { name: 'Remove', exact: true }).click()
      expect((await stored(page, uni.id)).plan).toHaveLength(1)
      await page.getByRole('button', { name: /^Saved timetables/ }).click()
      await page.getByRole('button', { name: 'Short week' }).click()
      expect((await stored(page, uni.id)).plan).toEqual(kept)

      await page.getByRole('button', { name: 'Export' }).click()
      const list = page.getByRole('dialog', { name: /^Take / })
      await expect(list).toContainText('Nothing is booked')
      const first = uni.sections.find((s) => s.id === kept[0].sections[0])!
      await expect(list).toContainText(first.officialId)
      await healthy(page)
      const file = page.waitForEvent('download')
      await list.getByRole('button', { name: 'Download calendar' }).click()
      expect((await file).suggestedFilename()).toBe(`pathway-${uni.id}-${uni.terms[0].id}.ics`)
    })
  }

for (const uni of universities.filter((u) => u.id === 'uoft'))
  test(`${uni.id} drags a class to another section and draws a commitment`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1100 })
    await start(page, uni.id, 'view=timetable', { plan: [CLASH[0]] })
    const from = (await page.locator('.wk-class').first().boundingBox())!
    await page.mouse.move(from.x + 40, from.y + 20)
    await page.mouse.down()
    await page.mouse.move(from.x + 60, from.y + 60, { steps: 5 })
    const target = page.locator('.wk-target:not(.bad)').first()
    const id = await target.getAttribute('data-target')
    const to = (await target.boundingBox())!
    await page.mouse.move(to.x + 30, to.y + 20, { steps: 5 })
    await page.mouse.up()
    await expect(page.locator('.toast')).toContainText('chosen')
    expect((await stored(page, uni.id)).plan[0].sections).toContain(id)

    const lane = (await page.locator('.wk-lane').nth(4).boundingBox())!
    await page.mouse.move(lane.x + 40, lane.y + lane.height - 100)
    await page.mouse.down()
    await page.mouse.move(lane.x + 40, lane.y + lane.height - 20, { steps: 5 })
    await page.mouse.up()
    await expect(page.getByRole('dialog', { name: 'Block Off Time' }).getByRole('button', { name: 'Fri', exact: true })).toHaveAttribute('aria-pressed', 'true')
  })

for (const [width, scheme] of [[1440, 'light'], [390, 'dark'], [320, 'light']] as const)
  test(`nyu plans supplied class times and commitments at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 })
    await page.emulateMedia({ colorScheme: scheme })
    await start(page, 'nyu', 'view=timetable', { plan: [{ code: 'PSYCH-UA 32', term: 's27', sections: ['PSYCH-UA-32-s27-001'] }] })
    const main = page.getByRole('main')
    await expect(page.locator('.wk-class').first()).toBeVisible()
    await expect(main).toContainText('PSYCH-UA 32')
    await healthy(page)
    await tab(page, 'Beside your week', 'Commitments')
    await page.getByRole('button', { name: 'Block off time' }).click()
    const form = page.getByRole('dialog', { name: 'Block Off Time' })
    await form.getByRole('textbox').fill('Work')
    await form.getByRole('button', { name: 'Fri', exact: true }).click()
    await form.getByRole('button', { name: 'Block this time' }).click()
    expect((await stored(page, 'nyu')).blocks).toMatchObject([{ label: 'Work', days: [5] }])
    await page.getByRole('button', { name: 'Export' }).click()
    await expect(page.getByRole('dialog', { name: /^Take / })).toContainText('PSYCH-UA 32')
    await healthy(page)
  })

for (const [width, scheme] of [[1440, 'light'], [390, 'dark'], [320, 'light']] as const)
  test(`nyu student brings class times at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 })
    await page.emulateMedia({ colorScheme: scheme })
    await start(page, 'nyu', 'view=timetable', { plan: [] })
    await page.getByRole('button', { name: 'Add class times' }).click()
    const form = page.getByRole('dialog', { name: 'Add Your Spring 2027 Class Times' })
    await form.getByLabel('Your classes').fill('nothing here')
    await form.getByRole('button', { name: 'Read my class times' }).click()
    await expect(form.getByRole('alert')).toContainText('No class times were found')
    await healthy(page)
    await form.getByLabel('Your classes').fill('ECON-UA 1\n001 Lecture MoWe 9:30AM - 10:45AM\n002 Recitation Fr 11:00AM - 12:15PM\nPSYCH-UA 1\n001 Lecture MoWe 10:00AM - 11:15AM\nZZ-UY 9999 001 Lecture Mo 1:00PM - 2:00PM')
    await form.getByRole('button', { name: 'Read my class times' }).click()
    await expect(form).toContainText('3 sections found')
    await expect(form).toContainText('ZZ-UY 9999 is not among the courses Pathway has')
    await healthy(page)
    await form.getByRole('button', { name: 'Add 2 courses to my week' }).click()
    await expect(page.locator('.toast')).toContainText('Class times added for 2 courses')
    await expect(page.getByRole('main')).toContainText('Conflict')
    await healthy(page)
    await page.reload()
    await expect(page.getByRole('main')).toContainText('Conflict')
    expect((await stored(page, 'nyu')).plan).toHaveLength(2)
  })

for (const [width, scheme] of [[1440, 'light'], [390, 'dark'], [320, 'light']] as const)
  test(`nyu shows graduate, weekend and supplied sections honestly at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 })
    await page.emulateMedia({ colorScheme: scheme })
    await start(page, 'nyu', 'view=timetable', { plan: [{ code: 'FINC-GB 2302', term: 's27', sections: ['FINC-GB-2302-s27-S1'] }] })
    await expect(page.getByRole('main')).toContainText('On the weekend')
    await healthy(page)
    await page.goto('/?view=timetable&course=FINC-GB%202302')
    const panel = page.locator('.panel')
    await expect(panel).toContainText('Graduate course')
    await tab(page, 'About FINC-GB 2302', 'Times')
    await expect(panel).toContainText('NYU Stern graduate schedule, read')
    await expect(panel).toContainText('A. Schmeits')
    await healthy(page)
    await page.goto('/?view=explore&course=MATH-UA%20121')
    await tab(page, 'About MATH-UA 121', 'Times')
    await expect(panel.getByRole('radio').first()).toBeEnabled()
    await expect(panel).toContainText('These times come from a list supplied to Pathway')
    await expect(panel).toContainText('Shorter class, often a recitation')
    await healthy(page)
  })

test('nyu student uploads a calendar file', async ({ page }) => {
  await start(page, 'nyu', 'view=timetable&tab=add', { plan: [] })
  await page.getByLabel('Or a calendar file').setInputFiles({ name: 'classes.ics', mimeType: 'text/calendar', buffer: Buffer.from('BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;TZID=America/New_York:20270120T093000\r\nDTEND;TZID=America/New_York:20270120T104500\r\nRRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270504T035959Z\r\nSUMMARY:ECON-UA 1 Lecture\r\nEND:VEVENT\r\nEND:VCALENDAR') })
  await expect(page.getByRole('dialog')).toContainText('1 section found')
})

test('a full-year course in progress is kept clear by choosing its section', async ({ page }) => {
  await start(page, 'uoft', 'view=timetable', { plan: [] })
  const pick = page.getByLabel('ECO200Y1 lecture')
  await expect(pick).toBeVisible()
  await healthy(page)
  await pick.selectOption({ index: 1 })
  await expect(page.locator('.toast')).toContainText('added to your commitments')
  await expect(pick).toHaveCount(0)
  expect((await stored(page, 'uoft')).blocks[0].label).toMatch(/^ECO200Y1 LEC/)
})

test('says what blocks a week that cannot work, and each fix makes it work', async ({ page }) => {
  await start(page, 'uoft', 'view=timetable&tab=options', {
    plan: [{ code: 'ECO326H1', term: 'w27', sections: ['ECO326H1-w27-LEC0101'] }], blocks: [{ id: 'w', label: 'Work', days: [1], start: 600, end: 720 }],
  })
  await expect(page.getByRole('heading', { name: 'No Timetable Fits Yet' })).toBeVisible()
  await healthy(page)
  await page.getByRole('button', { name: 'Free up "Work"' }).click()
  await expect(page.getByRole('heading', { name: '1 Timetable' })).toBeVisible()
})

for (const width of [320, 768, 1024, 1200])
  test(`no sideways scrolling at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await start(page, 'uoft', 'view=timetable', { plan: CLASH })
    await healthy(page)
    await page.getByRole('button', { name: 'Compare Timetables', exact: true }).click()
    await healthy(page)
  })

test('a graduate course names its own source and never claims to count', async ({ page }) => {
  await start(page, 'nyu', 'view=explore&course=COR1-GB 1303')
  const panel = page.locator('.panel')
  await expect(panel).toContainText("Doesn't count toward an undergraduate degree")
  await expect(panel).not.toContainText('NYU Bulletins, read')
  await expect(panel).not.toContainText('No prerequisites')
})

for (const [width, scheme] of [[1440, 'light'], [390, 'dark'], [320, 'light']] as const)
  test(`a student at a school without checked rules plans a week at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 })
    await page.emulateMedia({ colorScheme: scheme })
    await start(page, 'nyu', 'view=setup&tab=degree', { degree: null, programs: [], attempts: [], plan: [], complete: false })
    await page.getByLabel('Another NYU school').selectOption('Tandon School of Engineering')
    await healthy(page)
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByRole('main')).toContainText('Pathway does not check the rules of')
    await page.getByRole('checkbox', { name: /^Computer Science BS/ }).check()
    await healthy(page)
    await page.goto('/?view=overview')
    await expect(page.getByRole('main')).toContainText('Pathway does not check the rules of Tandon School of Engineering yet')
    await healthy(page)
    await page.goto('/?view=degree')
    await expect(page.getByRole('main')).not.toContainText('of 0 credits')
    await healthy(page)
    await page.goto('/?view=timetable&course=CS-UY%201134')
    await page.locator('.panel').getByRole('button', { name: 'Add CS-UY 1134 to Spring 2027', exact: true }).click()
    await expect(page.locator('.wk-class').first()).toBeVisible()
    await healthy(page)
  })
