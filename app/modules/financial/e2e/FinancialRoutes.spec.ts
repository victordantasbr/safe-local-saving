import { expect, test } from '@playwright/test'

test('exposes financial navigation and keeps route data behind the vault lock', async ({ page }) => {
  await page.goto('/finances')

  await expect(page.getByRole('heading', { name: 'Resumo financeiro' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Navegação financeira' })).toBeVisible()
  await expect(page.getByText('Cofre bloqueado')).toBeVisible()

  await page.getByRole('link', { name: 'Configurações' }).click()
  await expect(page).toHaveURL(/\/finances\/settings$/)
  await expect(page.getByRole('heading', { name: 'Cofre bloqueado' })).toBeVisible()
  await expect(page.getByText('Configurar ciclos financeiros')).toHaveCount(0)
})
