import { expect, test } from "@playwright/test";

import { DashboardPage } from "./pages/DashboardPage";

test.describe("Authenticated daily check-in journey", () => {
  test.afterEach(async ({ page }) => {
    const dashboardPage = new DashboardPage(page);
    await dashboardPage.goto();
    await dashboardPage.deleteAllCheckIns();
  });

  test("logs, merges, updates meals, resolves combined conflicts, persists across reload, and cleans up", async ({
    page,
  }) => {
    const dashboardPage = new DashboardPage(page);

    await test.step("open dashboard using stored auth state", async () => {
      await dashboardPage.goto();
      await dashboardPage.expectEmptyHistory();
    });

    await test.step("log initial daily fields and breakfast", async () => {
      await dashboardPage.fillSleepHours("7");
      await dashboardPage.fillBedtime("22:30");
      await dashboardPage.addNewMeal({
        type: "breakfast",
        time: "08:00",
        food: "Toast",
      });
      await dashboardPage.submitCheckIn();
      await dashboardPage.expectSavedStatus();

      await expect(dashboardPage.historyCards).toHaveCount(1);
      const card = dashboardPage.historyCards.first();
      await expect(card).toContainText("Daily log");
      await expect(card).toContainText("Sleep: 7h");
      await expect(card).toContainText("Bedtime: 22:30");
      await expect(card).toContainText("Meals logged: 1");
      await expect(card).toContainText("breakfast (08:00): Toast");
    });

    await test.step("merge previously empty fields onto the same day without prompts", async () => {
      await dashboardPage.fillWaterLitres("2");
      await dashboardPage.selectStressLevel("high");
      await dashboardPage.submitCheckIn();
      await dashboardPage.expectSavedStatus();

      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(dashboardPage.historyCards).toHaveCount(1);
      const card = dashboardPage.historyCards.first();
      await expect(card).toContainText("Sleep: 7h");
      await expect(card).toContainText("Bedtime: 22:30");
      await expect(card).toContainText("Water: 2L");
      await expect(card).toContainText("Stress: high");
      await expect(card).toContainText("breakfast (08:00): Toast");
    });

    await test.step("explicitly add to existing breakfast while preserving its original time", async () => {
      await dashboardPage.addUpdateExistingMeal({
        targetMealIndex: 0,
        updateMode: "add",
        food: "Orange juice",
      });
      await dashboardPage.submitCheckIn();
      await dashboardPage.expectSavedStatus();

      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(dashboardPage.historyCards).toHaveCount(1);
      const card = dashboardPage.historyCards.first();
      await expect(card).toContainText("Meals logged: 1");
      await expect(card).toContainText("breakfast (08:00): Toast, Orange juice");
    });

    await test.step("resolve duplicate meal modal then scalar overwrite modal in sequence", async () => {
      await dashboardPage.fillSleepHours("6.5");
      await dashboardPage.addNewMeal({
        type: "breakfast",
        food: "Coffee",
      });
      await dashboardPage.submitCheckIn();

      await dashboardPage.confirmDuplicateMealModal(
        "breakfast",
        "add_to_existing",
      );
      await dashboardPage.confirmReplaceConflictModal([
        "Sleep (hours)",
        "7",
        "6.5",
      ]);
      await dashboardPage.expectSavedStatus();
    });

    await test.step("persist merged state and session across full page reload", async () => {
      await page.reload();
      await dashboardPage.waitUntilReady();

      await expect(dashboardPage.historyCards).toHaveCount(1);
      const card = dashboardPage.historyCards.first();
      await expect(card).toContainText("Sleep: 6.5h");
      await expect(card).toContainText("Bedtime: 22:30");
      await expect(card).toContainText("Water: 2L");
      await expect(card).toContainText("Stress: high");
      await expect(card).toContainText("Meals logged: 1");
      await expect(card).toContainText(
        "breakfast (08:00): Toast, Orange juice, Coffee",
      );
    });

    await test.step("delete the check-in via the UI", async () => {
      await dashboardPage.deleteFirstCheckIn();
      await dashboardPage.expectEmptyHistory();
    });
  });
});
