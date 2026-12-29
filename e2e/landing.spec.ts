import { expect, test } from '@playwright/test'
import { healthy, login, start, tab, universities } from './helpers'

const PLAN = {
  uoft: { req: 'Upper-level economics', course: 'ECO375H1', first: 'Max Tabord-Meehan', second: 'Yuanyuan Wan', school: 'Arts & Science', program: 'Economics specialist', mix: /two majors/, taken: 11, said: 'Upper-level economics' },
  nyu: { req: 'Core B, social science', course: 'PSYCH-UA 32', first: null, second: null, school: 'Stern School of Business', program: 'Finance concentration', mix: /two concentrations/, taken: 11, said: 'Core B, social science is now fully planned' },
  purdue: { req: 'Linear algebra', course: 'MA 35100', first: 'Jakayla R Robbins', second: 'Takumi Murayama', school: 'College of Science', program: 'Computer science major', mix: /two majors/, taken: 11, said: 'Linear algebra' },
}

for (const uni of universities)
  for (const [width, scheme] of [[1440, 'light'], [390, 'dark']] as const) {
    const at = PLAN[uni.id]
    const term = uni.terms[0].name
    test.describe(`${uni.id} at ${width}`, () => {
      const errors: string[] = []
      test.beforeEach(async ({ page }) => {
        errors.length = 0
        page.on('pageerror', (e) => errors.push(e.message))
        await page.setViewportSize({ width, height: 850 })
        await page.emulateMedia({ colorScheme: scheme })
      })
      test.afterEach(() => expect(errors).toEqual([]))

      test('the preview connects requirement, professor, week and degree', async ({ page }) => {
        await page.goto('/')
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your Degree. Without the Guesswork.')
        await page.getByRole('button', { name: uni.name, exact: true }).first().click()
        await healthy(page)
        const frame = page.locator('.landing-frame')
        const need = frame.getByRole('button', { name: new RegExp(at.req) })
        await expect(need).toHaveAttribute('aria-pressed', 'true')
        if (at.second) await frame.getByRole('radio', { name: new RegExp(at.second) }).first().check()
        // Trying sections draws exactly those, and changes nothing until they are added.
        const trying = frame.locator('.wk-class.ghost')
        const said = frame.getByRole('status')
        const [main, part] = { uoft: ['LEC0201', null], nyu: ['Section 001', 'Section 002'], purdue: ['021', null] }[uni.id]
        await expect(said).toContainText(`Trying ${at.course} ${main}${part ? ` and ${part}` : ''}.`)
        await expect(trying.filter({ hasText: main! })).toHaveCount(uni.id === 'purdue' ? 3 : 2)
        if (part) {
          await expect(trying).toHaveCount(3)
          await frame.getByLabel(/^Also needs a/).selectOption({ label: 'Section 003, Tue 11 AM to 12:15 PM' })
          await expect(trying.filter({ hasText: part })).toHaveCount(0)
          await expect(trying).toHaveCount(3)
        }
        const before = await said.textContent()
        await frame.getByRole('button', { name: 'Cancel' }).click()
        await expect(trying).toHaveCount(0)
        expect(before).toContain(await said.textContent())
        await frame.getByRole('button', { name: new RegExp(`^${at.course}`) }).click()
        // The other university starts with a trial of its own, never this one.
        const other = universities.find((u) => u !== uni)!
        await page.getByRole('button', { name: other.name, exact: true }).first().click()
        await expect(frame.locator('.wk-class', { hasText: at.course })).toHaveCount(0)
        await page.getByRole('button', { name: uni.name, exact: true }).first().click()
        await frame.getByRole('button', { name: `Add ${at.course} to ${term}` }).click()
        await expect(frame.getByRole('status')).toContainText(at.said)
        // The other tabs change the same plan.
        if (at.first) {
          await tab(page, 'Features', 'Professors')
          await healthy(page)
          await page.getByRole('button', { name: new RegExp(`^Choose .* with ${at.first}`) }).first().click()
          await tab(page, 'Features', 'Degree')
          await expect(frame.getByRole('radio', { name: new RegExp(at.first), checked: true })).toHaveCount(1)
          await tab(page, 'Features', 'Timetable')
          await page.getByRole('checkbox', { name: 'No Friday classes' }).check()
          await healthy(page)
          await page.getByRole('button', { name: /^Use this week/ }).first().click()
          await tab(page, 'Features', 'Degree')
          await expect(frame.getByRole('status')).toContainText('New week chosen')
        }
        else {
          await tab(page, 'Features', 'Professors')
          await expect(page.getByText('Computer science and journalism only')).toBeVisible()
          await healthy(page)
        }
        await tab(page, 'Features', 'Courses')
        await page.getByRole('searchbox').fill(at.first ? 'no friday classes' : '300-level psychology')
        await expect(page.locator('.landing-read')).toContainText(at.first ? 'No Friday classes' : 'Psychology')
        await healthy(page)
        await tab(page, 'Features', 'Degree')
        await frame.getByRole('button', { name: 'Open this plan' }).click()
        await login(page)
        await expect(page.locator('.shell')).toBeVisible()
        const plan = await page.evaluate((id) => JSON.parse(localStorage.getItem('pathway:v2')!).profiles[id].plan, uni.id)
        expect(plan.map((p: { code: string }) => p.code)).toContain(at.course)
      })

      test('a new student is guided from nothing to a first course', async ({ page }) => {
        await page.goto('/')
        await page.getByRole('button', { name: uni.name, exact: true }).first().click()
        await page.getByRole('main').getByRole('button', { name: 'Start planning' }).click()
        await login(page)
        const title = page.getByRole('heading', { level: 1 })
        await expect(title).toHaveText('Which School Are You In?')
        await healthy(page)
        await page.getByRole('radio', { name: at.school }).check()
        await page.getByRole('button', { name: 'Continue' }).click()
        await expect(title).toBeFocused()
        await expect(page.getByText(at.mix)).toBeVisible()
        await page.getByLabel('Search programs').fill(at.program)
        await page.getByRole('checkbox', { name: at.program }).first().check()
        await expect(page.getByText('That makes a full degree')).toBeVisible()
        await healthy(page)
        await page.getByRole('button', { name: 'Continue' }).click()
        await page.getByLabel('Your courses, one on each line').fill(`${uni.sample.paste}\nABC999 B`)
        await page.getByRole('button', { name: 'Read my courses' }).click()
        await expect(page.getByText('1 line needs a look')).toBeVisible()
        await healthy(page)
        await page.getByRole('button', { name: 'Remove ABC999' }).click()
        await page.getByRole('button', { name: `Add ${at.taken} courses` }).click()
        await expect(page.locator('.toast')).toContainText(`${at.taken} courses added to your record`)
        await page.getByRole('button', { name: 'Pick from the catalogue' }).click()
        await healthy(page)
        await page.getByRole('button', { name: 'Continue' }).click()
        await expect(title).toHaveText('Here Is Where You Stand')
        const speed = page.getByRole('slider')
        const estimate = page.locator('section', { has: speed }).locator('p[role=status]')
        const before = await estimate.textContent()
        await speed.press('Home')
        await expect(estimate).not.toHaveText(before!)
        await page.getByRole('button', { name: /^Add .* to / }).first().click()
        await expect(page.locator('.toast')).toContainText('added to')
        await healthy(page)
        await page.goBack()
        await expect(title).toHaveText('What Have You Taken So Far?')
        await page.goForward()
        await page.getByRole('button', { name: 'Go to my overview' }).click()
        await expect(page).toHaveURL(/view=overview/)
      })

      test('settings change, reset and undo', async ({ page }) => {
        await start(page, uni.id, 'view=setup')
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your Details')
        for (const name of ['School', 'Programs', 'Pace', 'Data', 'Courses']) {
          await tab(page, 'Your details', name)
          await healthy(page)
        }
        await page.getByRole('button', { name: /^Edit / }).first().click()
        await page.getByLabel('Status').selectOption('now')
        await page.getByRole('button', { name: 'Done' }).click()
        await tab(page, 'Your details', 'Data')
        await page.getByRole('button', { name: 'Start over' }).click()
        await healthy(page)
        await page.getByRole('button', { name: 'Clear my details' }).click()
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Which School Are You In?')
        await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
        await page.goBack()
        await tab(page, 'Your details', 'Courses')
        await expect(page.getByRole('heading', { name: 'On your record' })).toBeVisible()
      })

      test('a returning student keeps their own plan', async ({ page }) => {
        await start(page, uni.id, 'view=setup', { saved: [], pace: uni.load.max })
        await page.goto('/?view=home')
        await expect(page.getByRole('button', { name: `Continue your ${uni.short} plan` }).first()).toBeVisible()
        await page.getByRole('button', { name: 'Explore a demo plan' }).click()
        const ask = page.getByRole('dialog')
        await expect(ask).toContainText('You already have')
        await healthy(page)
        await ask.getByRole('button', { name: 'Open my plan' }).click()
        await expect(page.locator('.shell')).toBeVisible()
        expect(await page.evaluate((id) => JSON.parse(localStorage.getItem('pathway:v2')!).profiles[id].pace, uni.id)).toBe(uni.load.max)
      })
    })
  }
