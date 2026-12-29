import { expect, test } from '@playwright/test'
import { healthy, start, universities } from './helpers'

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
