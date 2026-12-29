import { expect, test, type Page } from '@playwright/test'
import type { Planned, UniversityId } from '../src/domain/types'
import { healthy, start, universities } from './helpers'

const uniOf = (id: UniversityId) => universities.find((u) => u.id === id)!
/** Section ids of one course in the first term. */
const plan = (id: UniversityId, code: string, ...codes: string[]): Planned => {
  const uni = uniOf(id)
  return { code, term: uni.terms[0].id, sections: codes.map((c) => uni.sections.find((s) => s.course === code && s.term === uni.terms[0].id && s.code === c)!.id) }
}
const stored = (page: Page, id: UniversityId) => page.evaluate((u) => JSON.parse(localStorage.getItem('pathway:v2')!).profiles[u], id)

/** Two classes that overlap, the course to move, and a course whose lecture can be dragged elsewhere. */
const CASES = {
  uoft: { clash: [plan('uoft', 'ECX101H1', 'LEC0101', 'TUT0101'), plan('uoft', 'MTX223H1', 'LEC0101', 'TUT0101')], text: 'ECX101H1 LEC0101 overlaps MTX223H1 LEC0101' },
  nyu: { clash: [plan('nyu', 'ECON-UX 10', 'LEC 001', 'RCT 003'), plan('nyu', 'FINC-UX 2', 'LEC 001')], text: 'ECON-UX 10 LEC 001 overlaps FINC-UX 2 LEC 001' },
} as const

for (const uni of universities)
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
      await page.locator('.timetable-rail').getByRole('button', { name: `Add ${code} to ${term}`, exact: true }).click()
      await expect(page.locator('.toast')).toContainText(`${code} added`)
      await expect(page.locator('.wk-class').first()).toBeVisible()

      // The class opens beside the week with its professor and other sections.
      await page.locator('.wk-class').first().click()
      const panel = page.locator('.panel')
      await expect(panel).toContainText('Demo reviews')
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
      await page.getByRole('button', { name: 'Block off time' }).click()
      const form = page.getByRole('dialog', { name: 'Block off time' })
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
      const { clash, text } = CASES[uni.id]
      await open(page, 'view=timetable', { plan: clash })
      const trouble = page.locator('.timetable-trouble').first()
      await expect(trouble).toContainText(text)
      await healthy(page)
      await trouble.getByRole('button').first().click()
      await expect(page.locator('.timetable-trouble')).toHaveCount(0)
      await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
      await expect(trouble).toContainText(text)

      await page.getByRole('button', { name: 'Compare timetables', exact: true }).click()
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
      if (width < 768) await page.getByText('Preferences and commitments').click()
      await page.getByRole('group', { name: 'Days off' }).getByRole('button', { name: 'Fri', exact: true }).click()
      expect((await stored(page, uni.id)).prefs.daysOff).toEqual([5])

      // Change the week, then come back to the saved one.
      await page.getByRole('button', { name: 'My week' }).click()
      await page.locator('.timetable-open').first().click()
      await page.locator('.panel').getByRole('button', { name: 'Remove', exact: true }).click()
      expect((await stored(page, uni.id)).plan).toHaveLength(1)
      await page.getByRole('button', { name: /^Saved timetables/ }).click()
      await page.getByRole('button', { name: 'Short week' }).click()
      expect((await stored(page, uni.id)).plan).toEqual(kept)

      await page.getByRole('button', { name: 'Review and export' }).click()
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

for (const uni of universities)
  test(`${uni.id} drags a class to another section and draws a commitment`, async ({ page }) => {
    const { clash } = CASES[uni.id]
    await page.setViewportSize({ width: 1440, height: 1100 })
    await start(page, uni.id, 'view=timetable', { plan: [clash[0]] })
    const from = (await page.locator('.wk-class').first().boundingBox())!
    await page.mouse.move(from.x + 40, from.y + 20)
    await page.mouse.down()
    await page.mouse.move(from.x + 60, from.y + 60, { steps: 5 })
    const target = page.locator('.wk-target:not(.bad)').first()
    const id = await target.getAttribute('data-target')
    const to = (await target.boundingBox())!
    await page.mouse.move(to.x + 30, to.y + 20, { steps: 5 })
    await page.mouse.up()
    await expect(page.locator('.toast')).toContainText('moved from')
    expect((await stored(page, uni.id)).plan[0].sections).toContain(id)

    const lane = (await page.locator('.wk-lane').nth(4).boundingBox())!
    await page.mouse.move(lane.x + 40, lane.y + lane.height - 100)
    await page.mouse.down()
    await page.mouse.move(lane.x + 40, lane.y + lane.height - 20, { steps: 5 })
    await page.mouse.up()
    await expect(page.getByRole('dialog', { name: 'Block off time' }).getByRole('button', { name: 'Fri', exact: true })).toHaveAttribute('aria-pressed', 'true')
  })

test('says what blocks a week that cannot work, and each fix makes it work', async ({ page }) => {
  await start(page, 'uoft', 'view=timetable&tab=options', {
    plan: [plan('uoft', 'ECX306H1', 'LEC0101')], blocks: [{ id: 'w', label: 'Work', days: [1], start: 720, end: 1020 }],
  })
  await expect(page.getByRole('heading', { name: 'No timetable fits yet' })).toBeVisible()
  await healthy(page)
  await page.getByRole('button', { name: 'Free up "Work"' }).click()
  await expect(page.getByRole('heading', { name: '1 timetable worth a look' })).toBeVisible()
})

for (const width of [320, 768, 1024, 1200])
  test(`no sideways scrolling at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await start(page, 'nyu', 'view=timetable', { plan: [...CASES.nyu.clash] })
    await healthy(page)
    await page.getByRole('button', { name: 'Compare timetables', exact: true }).click()
    await healthy(page)
  })
