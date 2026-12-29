import { expect, test } from '@playwright/test'
import { healthy, login, universities } from './helpers'

for (const [width, scheme] of [[1440, 'light'], [390, 'dark'], [320, 'light']] as const)
  test(`every screen waits for a log in, and each email keeps its own plan at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.emulateMedia({ colorScheme: scheme })
    const uni = universities[0]
    const finish = page.getByRole('heading', { level: 1, name: 'You Could Finish in' })
    const logout = async () => {
      await page.locator('.side-school, .dock .menu-wrap > button, .dock button[aria-haspopup]').locator('visible=true').last().click()
      await page.getByRole('button', { name: 'Log out' }).locator('visible=true').click()
    }
    for (const view of ['overview', 'explore', 'setup']) {
      await page.goto(`/?view=${view}`)
      await expect(page.getByRole('heading', { level: 1, name: 'Log In to Pathway' })).toBeVisible()
      await expect(page.locator('.shell')).toHaveCount(0)
    }
    await healthy(page)
    await login(page, 'not an email')
    await expect(page.locator('#login-error')).toContainText('Enter an email address')
    await healthy(page)
    await page.goto('/')
    await page.getByRole('button', { name: 'Explore a demo plan' }).click()
    await login(page, 'First@Example.com')
    await expect(finish).toBeVisible()
    await page.reload()
    await expect(finish).toBeVisible()
    await logout()
    // Someone else finds nothing of the first plan.
    await page.getByRole('main').getByRole('button', { name: 'Start planning' }).click()
    await login(page, 'second@example.com')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Which School Are You In?')
    await page.goto('/?view=overview')
    await expect(finish).toHaveCount(0)
    await logout()
    // The first student gets their own back, even through "Start planning".
    await page.getByRole('main').getByRole('button', { name: 'Start planning' }).click()
    await login(page, 'first@example.com ')
    await expect(finish).toBeVisible()
    expect(await page.evaluate((id) => JSON.parse(localStorage.getItem('pathway:v2')!).profiles[id].attempts.length, uni.id)).toBe(uni.sample.attempts.length)
  })
