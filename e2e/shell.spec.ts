import { expect, test } from '@playwright/test'
import { healthy, login, start, universities } from './helpers'

for (const uni of universities)
  for (const [width, scheme] of [[1440, 'light'], [390, 'dark']] as const)
    test(`${uni.id} shell, palette and panel at ${width}`, async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.setViewportSize({ width, height: 850 })
      await page.emulateMedia({ colorScheme: scheme })
      await start(page, uni.id, 'view=explore')
      await healthy(page)
      await page.keyboard.press('Control+k')
      const code = uni.sample.saved[0]
      await page.keyboard.type(code)
      await healthy(page)
      await page.keyboard.press('Enter')
      const panel = page.locator('.panel')
      await expect(panel).toContainText(uni.courses.find((c) => c.code === code)!.title)
      await healthy(page)
      await panel.getByRole('button', { name: `Add ${code} to ${uni.terms[0].name}`, exact: true }).click()
      await expect(page.locator('.toast')).toContainText(`${code} added`)
      await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
      await expect(panel.getByRole('button', { name: `Add ${code} to ${uni.terms[0].name}`, exact: true })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)
      expect(errors).toEqual([])
    })

for (const uni of universities) for (const [width, scheme] of [[1280, 'light'], [768, 'dark']] as const)
  test(`${uni.id} every screen at ${width}`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width, height: 850 })
    await page.emulateMedia({ colorScheme: scheme })
    await start(page, uni.id, 'view=overview')
    const nav = page.getByRole('navigation', { name: 'Main' }).locator('visible=true')
    for (const name of ['Overview', 'My Degree', 'Explore Courses', 'Timetable', 'Professors', /^Saved/, 'Settings']) {
      await nav.getByRole('button', { name }).click()
      await healthy(page)
    }
    await page.goto('/?view=home')
    await healthy(page)
  })

test('the sidebar folds, stays folded, and gives each screen back as it was left', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 850 })
  await start(page, 'uoft', 'view=explore')
  const side = page.locator('.side')
  await page.getByRole('button', { name: 'Collapse sidebar' }).click()
  await expect(side).toHaveJSProperty('offsetWidth', 64)
  await page.reload()
  await expect(side).toHaveJSProperty('offsetWidth', 64)
  await page.getByRole('button', { name: 'Prerequisites met', exact: true }).click()
  await page.evaluate(() => scrollTo(0, 400))
  await side.getByRole('button', { name: 'Timetable' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('timetable')
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await side.getByRole('button', { name: 'Explore Courses' }).click()
  await expect(page.getByRole('button', { name: 'Prerequisites met', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(() => scrollY)).toBe(400)
  await page.getByRole('separator', { name: 'Width of your week' }).press('ArrowLeft')
  await expect(page.getByRole('separator', { name: 'Width of your week' })).toHaveAttribute('aria-valuenow', '380')
  // Each university keeps its own plan and filters.
  await side.getByRole('button', { name: /Switch university/ }).click()
  await page.getByRole('menuitemradio', { name: 'New York University' }).click()
  await side.getByRole('button', { name: 'Explore Courses' }).click()
  await expect(page.getByRole('button', { name: 'Prerequisites met', exact: true })).toHaveAttribute('aria-pressed', 'false')
})

for (const [system, host] of [['dark', 'light'], ['light', 'dark'], ['dark', null], ['light', null]] as const)
  test(`light and dark switch on the first press, on a ${system} device${host ? ` inside a ${host} page` : ''}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 850 })
    await page.emulateMedia({ colorScheme: system })
    await page.goto('/')
    const press = page.getByRole('button', { name: 'Switch light or dark' })
    await expect(press).toBeVisible()
    // The page around a preview sets its own theme after loading, and puts it back whenever it changes.
    if (host) await page.evaluate((h) => {
      const root = document.documentElement
      const stamp = () => { if (root.dataset.theme !== h) root.dataset.theme = h }
      stamp()
      new MutationObserver(stamp).observe(root, { attributes: true })
    }, host)
    const shows = (theme: string) => expect(page.locator('body')).toHaveCSS('background-color', theme === 'dark' ? 'rgb(14, 18, 32)' : 'rgb(248, 248, 246)')
    const first = host ?? system
    const other = first === 'dark' ? 'light' : 'dark'
    await shows(first)
    await press.click()
    await shows(other)
    await press.click()
    await shows(first)
    await page.getByRole('button', { name: 'Explore a demo plan' }).click()
    await login(page)
    await expect(page.locator('.shell')).toBeVisible()
    await press.click()
    await shows(other)
    await page.reload()
    await shows(other)
  })
