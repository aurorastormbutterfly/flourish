import { type Page } from "@playwright/test";

export interface RegisterAccountInput {
  fullName: string;
  email: string;
  password: string;
}

export interface SignInInput {
  email: string;
  password: string;
}

export class AuthPage {
  constructor(private readonly page: Page) {}

  async gotoRegister(): Promise<void> {
    await this.page.goto("/register");
  }

  async gotoLogin(): Promise<void> {
    await this.page.goto("/login");
  }

  async registerAccount(input: RegisterAccountInput): Promise<void> {
    await this.page.getByLabel(/full name/i).fill(input.fullName);
    await this.page.getByLabel(/email address/i).fill(input.email);
    await this.page.getByLabel(/^password$/i).fill(input.password);
    await this.page.getByRole("button", { name: /^create account$/i }).click();
  }

  async signIn(input: SignInInput): Promise<void> {
    await this.page.getByLabel(/email address/i).fill(input.email);
    await this.page.getByLabel(/^password$/i).fill(input.password);
    await this.page.getByRole("button", { name: /^sign in$/i }).click();
  }
}
