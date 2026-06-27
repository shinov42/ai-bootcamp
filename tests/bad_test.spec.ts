// TMS Case ID: QA-842
// Test Steps (from TMS):
// 1. Open login page
// 2. Enter valid credentials
// 3. Click submit button
// 4. Verify dashboard is visible

import { test, expect } from '@playwright/test';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';

test('User login and dashboard verification', async ({ page }) => {
  const loginPage = new LoginPage(page);
  const dashboardPage = new DashboardPage(page);

  const testEmail = 'test@test.com';
  const testPassword = 'SecurePassword123!';

  // Step 1: Open login page
  await loginPage.navigateToLoginPage();

  // Step 2: Enter valid credentials
  await loginPage.enterEmail(testEmail);
  await loginPage.enterPassword(testPassword);

  // Step 3: Click submit button
  await loginPage.clickSubmitButton();

  // Step 4: Verify dashboard is visible
  const isDashboardVisible = await dashboardPage.verifyDashboardIsVisible();
  expect(isDashboardVisible).toBe(true);
});
