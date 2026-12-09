import { expect, type Locator, type Page } from "@playwright/test";

export type HistoryFilterLabel = "Today" | "This week" | "This month" | "All";

export class DashboardPage {
  readonly historySection: Locator;
  readonly historyCards: Locator;

  constructor(private readonly page: Page) {
    this.historySection = page.getByRole("region", { name: "Check-in history" });
    this.historyCards = this.historySection.locator(":scope > ul > li");
  }

  async goto(): Promise<void> {
    await this.page.goto("/dashboard");
    await this.waitUntilReady();
  }

  async waitUntilReady(): Promise<void> {
    await expect(this.page).toHaveURL(/\/dashboard/);
    await expect(this.historySection).toBeVisible();
    await expect(
      this.historySection.getByText("Loading your check-ins..."),
    ).toBeHidden();
  }

  async selectFilter(label: HistoryFilterLabel): Promise<void> {
    await this.historySection
      .getByRole("button", { name: label, exact: true })
      .click();
  }

  async navigateToCheckIn(): Promise<void> {
    await this.page.getByRole("link", { name: "Check in", exact: true }).click();
    await expect(this.page).toHaveURL(/\/checkin/);
  }

  async deleteFirstCheckIn(): Promise<void> {
    const deleteButtons = this.historySection.getByRole("button", {
      name: /^Delete /i,
    });
    const currentCount = await deleteButtons.count();
    await deleteButtons.first().click();
    await expect(
      this.historySection.getByText("Loading your check-ins..."),
    ).toBeHidden();
    await expect(deleteButtons).toHaveCount(currentCount - 1);
  }

  async deleteAllCheckIns(): Promise<void> {
    const deleteButtons = this.historySection.getByRole("button", {
      name: /^Delete /i,
    });
    while ((await deleteButtons.count()) > 0) {
      await this.deleteFirstCheckIn();
    }
    await this.expectEmptyHistory();
  }

  async expectEmptyHistory(): Promise<void> {
    await expect(
      this.historySection.getByText(/No check-ins logged yet\./i),
    ).toBeVisible();
  }
}
