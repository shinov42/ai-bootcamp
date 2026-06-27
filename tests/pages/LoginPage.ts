import { Page, Locator } from '@playwright/test';

export class LoginPage {
  private page: Page;
  private loginForm: Locator;
  private emailInput: Locator;
  private passwordInput: Locator;
  private submitButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.loginForm = page.locator('#login-form-container-v2-new');
    this.emailInput = page.locator('input[data-testid="email-input-field-primary"]');
    this.passwordInput = page.locator('input[placeholder="Enter your password here"]');
    this.submitButton = page.locator('.btn-primary-123-new');
  }

  async navigateToLoginPage(): Promise<void> {
    await this.page.goto('/login');
    await this.loginForm.waitFor({ state: 'visible' });
  }

  async enterEmail(email: string): Promise<void> {
    await this.emailInput.fill(email);
  }

  async enterPassword(password: string): Promise<void> {
    await this.passwordInput.fill(password);
  }

  async clickSubmitButton(): Promise<void> {
    await this.submitButton.click();
  }

  async login(email: string, password: string): Promise<void> {
    await this.navigateToLoginPage();
    await this.enterEmail(email);
    await this.enterPassword(password);
    await this.clickSubmitButton();
  }
}
