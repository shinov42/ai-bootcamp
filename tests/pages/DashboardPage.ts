import { Page, Locator } from '@playwright/test';

export class DashboardPage {
  private page: Page;
  private dashboardHeader: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dashboardHeader = page.locator('.dashboard-header-main-v2');
  }

  async verifyDashboardIsVisible(): Promise<boolean> {
    await this.dashboardHeader.waitFor({ state: 'visible' });
    return this.dashboardHeader.isVisible();
  }
}
