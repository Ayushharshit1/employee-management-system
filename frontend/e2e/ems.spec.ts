import { test, expect } from '@playwright/test';

const adminEmail = process.env.E2E_ADMIN_EMAIL || process.env.BOOTSTRAP_ADMIN_EMAIL || '';
const adminPassword = process.env.E2E_ADMIN_PASSWORD || process.env.BOOTSTRAP_ADMIN_PASSWORD || '';

test.describe('Enterprise EMS End-to-End Suite', () => {
  test('1 & 10. Opens app and redirects unauthorized route access to login', async ({ page }) => {
    await page.goto('/employees');
    await expect(page).toHaveURL(/\/login/);
    await expect(page).toHaveTitle('Enterprise EMS · Sign In');
    await expect(page.getByText(/Enterprise EMS/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Sign In/i })).toBeVisible();
  });

  test('2-9. Full admin flow: login, dashboard, employee add/edit, departments, leaves, logout', async ({
    page,
  }) => {
    test.skip(
      !adminEmail || !adminPassword,
      'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD (or BOOTSTRAP_ADMIN_*) to run live E2E tests'
    );

    const uniqueSuffix = Date.now().toString().slice(-5);
    const empCode = `E2E-${uniqueSuffix}`;
    const empEmail = `e2e.${uniqueSuffix}@ems.local`;

    // 2. Administrator login
    await page.goto('/login');
    await page.getByLabel(/Work Email/i).fill(adminEmail);
    await page.getByLabel(/Password/i).fill(adminPassword);
    await page.getByRole('button', { name: /Sign In/i }).click();

    // 3. Dashboard loading
    await expect(page.getByText(/Executive Workforce Overview/i)).toBeVisible();
    await expect(page).toHaveTitle('Enterprise EMS · Overview');
    await expect(page.getByText(/Total Employees/i)).toBeVisible();
    await expect(page.getByText(/Employee Growth/i)).toBeVisible();
    await expect(page.getByText(/Department Distribution/i)).toBeVisible();

    // 4. Department listing (ensure at least one active department exists on fresh installs)
    await page.getByRole('link', { name: 'Departments' }).click();
    await expect(page).toHaveURL(/\/departments/);
    await expect(page).toHaveTitle('Enterprise EMS · Departments');
    await expect(page.getByRole('heading', { name: 'Departments' })).toBeVisible();
    await page.getByLabel('Active only').check();
    await expect(
      page.locator('table').or(page.getByText('No departments found'))
    ).toBeVisible();
    if (await page.getByText('No departments found').isVisible()) {
      await page.getByRole('button', { name: /Add Department/i }).click();
      const deptDialog = page.getByRole('dialog');
      await deptDialog.locator('input').nth(0).fill('Engineering');
      await deptDialog.locator('input').nth(1).fill('ENG');
      await deptDialog.getByRole('button', { name: /^Create$/i }).click();
      await expect(page.locator('tr', { hasText: 'Engineering' })).toBeVisible();
    }

    // 5. Employee listing
    await page.getByRole('link', { name: 'Employees' }).click();
    await expect(page).toHaveURL(/\/employees/);
    await expect(page).toHaveTitle('Enterprise EMS · Employees');
    await expect(page.getByRole('heading', { name: 'Employees' })).toBeVisible();

    // 6. Adding an employee
    await page.getByRole('button', { name: /Add Employee/i }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/Employee Code/i).fill(empCode);
    await dialog.getByLabel(/First Name/i).fill('Playwright');
    await dialog.getByLabel(/Last Name/i).fill('Tester');
    await dialog.getByLabel(/^Email/i).fill(empEmail);
    await dialog.getByLabel(/Phone/i).fill('+1-555-0198');
    await dialog.getByLabel(/Designation/i).fill('SDET Engineer');
    await dialog.getByRole('button', { name: /Create Employee/i }).click();

    await page.getByLabel('Search employees').fill(empCode);
    await expect(page.locator('tr', { hasText: empCode })).toContainText('Playwright Tester');

    // 7. Editing an employee
    const row = page.locator('tr', { hasText: empCode });
    await row.getByTitle('Edit Employee').click();
    const editDialog = page.getByRole('dialog');
    await editDialog.getByLabel(/Designation/i).fill('Principal SDET');
    await editDialog.getByRole('button', { name: /Save Changes/i }).click();
    await expect(page.locator('tr', { hasText: empCode })).toContainText('Principal SDET');

    // Deactivate the dedicated E2E test employee
    await page.locator('tr', { hasText: empCode }).getByTitle('Deactivate Employee').click();
    await page.getByRole('dialog').getByRole('button', { name: /Deactivate/i }).click();
    await expect(page.locator('tr', { hasText: empCode })).toContainText('INACTIVE');

    // 8. Leave management
    await page.getByRole('link', { name: 'Leave Management' }).click();
    await expect(page).toHaveURL(/\/leaves/);
    await expect(page).toHaveTitle('Enterprise EMS · Leave Management');
    await expect(page.getByRole('heading', { name: 'Leave Management' })).toBeVisible();

    // 9. Logout
    await page.getByRole('button', { name: /Logout/i }).click();
    await expect(page).toHaveURL(/\/login/);

    // 10. Unauthorized route after logout
    await page.goto('/users');
    await expect(page).toHaveURL(/\/login/);
  });
});
