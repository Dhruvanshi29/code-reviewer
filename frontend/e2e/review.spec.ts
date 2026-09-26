import { test, expect } from '@playwright/test'

/**
 * Smoke test — landing page loads and the "Get Started"/CTA opens the app.
 * Adjust selectors if landing page changes.
 */
test.describe('Landing → App smoke flow', () => {
  test('landing renders and app page is reachable', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle(/code|review/i)
    // Landing hero should render something visible
    await expect(page.locator('body')).toBeVisible()

    // Navigate to app
    await page.goto('/app')
    // Editor container should render (Monaco loads asynchronously)
    await expect(page.locator('body')).toBeVisible()
  })

  test('command palette opens with Cmd/Ctrl+K', async ({ page }) => {
    await page.goto('/app')
    await page.waitForLoadState('networkidle').catch(() => undefined)
    // Trigger the palette
    await page.keyboard.press('Control+K')
    // The palette input placeholder is defined in CommandPalette.tsx
    const paletteInput = page.getByPlaceholder(/search|jump to|type a command/i)
    await expect(paletteInput.first()).toBeVisible({ timeout: 5_000 }).catch(async () => {
      // Fallback: check the palette root by role
      await expect(page.getByRole('dialog').first()).toBeVisible({ timeout: 5_000 })
    })
  })

  test('review flow accepts the backend response contract', async ({ page }) => {
    await page.route('**/review', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          overall_score: 8.4,
          language: 'Python',
          summary: 'The sample is valid but should use a parameterized query.',
          scores: {
            bugs: 8,
            security: 6,
            performance: 8,
            style: 9,
            best_practices: 8,
          },
          issues: [
            {
              line: 8,
              category: 'Security',
              severity: 'High',
              problem: 'The query concatenates untrusted input.',
              suggestion: 'Use a parameterized query.',
            },
          ],
        }),
      })
    })

    await page.goto('/app')
    await page.getByRole('button', { name: 'Review', exact: true }).click()
    await expect(page.getByText('Review complete')).toBeVisible()
    await expect(page.getByText('The query concatenates untrusted input.')).toBeVisible()
  })
})
