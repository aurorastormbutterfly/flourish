import { expect, test } from "@playwright/test";

import { CheckInPage } from "./pages/CheckInPage";
import { DashboardPage } from "./pages/DashboardPage";

test.describe("Atomic daily check-in and dashboard journeys", () => {
  test.beforeEach(async ({ page }) => {
    const dashboardPage = new DashboardPage(page);
    await dashboardPage.goto();
    await dashboardPage.deleteAllCheckIns();
  });

  test.afterEach(async ({ page }) => {
    const dashboardPage = new DashboardPage(page);
    await dashboardPage.goto();
    await dashboardPage.deleteAllCheckIns();
  });

  test("builds one day cumulatively via small atomic check-ins and displays it on the dashboard", async ({
    page,
  }) => {
    const checkInPage = new CheckInPage(page);
    const dashboardPage = new DashboardPage(page);

    await checkInPage.goto();
    await checkInPage.expectEmptyTodayLog();

    await test.step("log morning sleep only", async () => {
      await checkInPage.fillSleepHours("7");
      await checkInPage.fillBedtime("22:30");
      await checkInPage.submitCheckIn();
      await checkInPage.expectSavedStatus();

      await expect(checkInPage.todayCards).toHaveCount(1);
      await expect(checkInPage.todayCards.first()).toContainText("Sleep: 7h");
      await expect(checkInPage.todayCards.first()).toContainText(
        "Bedtime: 22:30",
      );
    });

    await test.step("log breakfast separately without prompts", async () => {
      await checkInPage.addNewMeal({
        type: "breakfast",
        time: "08:00",
        food: "Toast",
      });
      await checkInPage.submitCheckIn();
      await checkInPage.expectSavedStatus();

      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(checkInPage.todayCards).toHaveCount(1);
      await expect(checkInPage.todayCards.first()).toContainText(
        "breakfast (08:00): Toast",
      );
    });

    await test.step("log afternoon water and stress separately", async () => {
      await checkInPage.fillWaterLitres("2");
      await checkInPage.selectStressLevel("high");
      await checkInPage.submitCheckIn();
      await checkInPage.expectSavedStatus();

      await expect(page.getByRole("dialog")).toHaveCount(0);
      const card = checkInPage.todayCards.first();
      await expect(card).toContainText("Sleep: 7h");
      await expect(card).toContainText("Water: 2L");
      await expect(card).toContainText("Stress: high");
      await expect(card).toContainText("breakfast (08:00): Toast");
    });

    await test.step("persist across reload and view history with filters on /dashboard", async () => {
      await page.reload();
      await checkInPage.waitUntilReady();
      await expect(checkInPage.todayCards).toHaveCount(1);

      await checkInPage.navigateToDashboard();
      await dashboardPage.waitUntilReady();

      await expect(dashboardPage.historyCards).toHaveCount(1);
      const historyCard = dashboardPage.historyCards.first();
      await expect(historyCard).toContainText("Sleep: 7h");
      await expect(historyCard).toContainText("Water: 2L");
      await expect(historyCard).toContainText("breakfast (08:00): Toast");

      await dashboardPage.selectFilter("Today");
      await expect(dashboardPage.historyCards).toHaveCount(1);
      await dashboardPage.selectFilter("This week");
      await expect(dashboardPage.historyCards).toHaveCount(1);
    });
  });

  test("updates an existing meal inline and resolves duplicate meal and overwrite conflicts", async ({
    page,
  }) => {
    const checkInPage = new CheckInPage(page);

    await checkInPage.goto();

    await checkInPage.fillSleepHours("7");
    await checkInPage.addNewMeal({
      type: "breakfast",
      time: "08:00",
      food: "Toast",
    });
    await checkInPage.submitCheckIn();
    await checkInPage.expectSavedStatus();

    await test.step("add to existing breakfast inline without triggering a modal", async () => {
      await checkInPage.addUpdateExistingMeal({
        targetMealIndex: 0,
        updateMode: "add",
        food: "Orange juice",
      });
      await checkInPage.submitCheckIn();
      await checkInPage.expectSavedStatus();

      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(checkInPage.todayCards.first()).toContainText(
        "breakfast (08:00): Toast, Orange juice",
      );
    });

    await test.step("resolve duplicate meal modal then scalar overwrite modal in sequence", async () => {
      await checkInPage.fillSleepHours("6.5");
      await checkInPage.addNewMeal({
        type: "breakfast",
        food: "Coffee",
      });
      await checkInPage.submitCheckIn();

      await checkInPage.confirmDuplicateMealModal(
        "breakfast",
        "add_to_existing",
      );
      await checkInPage.confirmReplaceConflictModal([
        "Sleep (hours)",
        "7",
        "6.5",
      ]);
      await checkInPage.expectSavedStatus();

      const card = checkInPage.todayCards.first();
      await expect(card).toContainText("Sleep: 6.5h");
      await expect(card).toContainText(
        "breakfast (08:00): Toast, Orange juice, Coffee",
      );
    });
  });

  test("reviews stubbed AI extraction in the focused modal, edits fields, and saves to Postgres", async ({
    page,
  }) => {
    const checkInPage = new CheckInPage(page);
    const dashboardPage = new DashboardPage(page);
    const noteText =
      "Bad migraine today, 9 out of 10 pain with nausea, 3 hours poor sleep.";

    await page.route("**/api/v1/checkins/extract", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          raw_text: noteText,
          episode_status: "migraine",
          pain_severity: 9,
          episode_details: { nausea: true },
          sleep_hours: 3,
          cycle_day: null,
          custom_fields: { sleep_quality: "poor", water_litres: 0 },
          untracked_factors: [
            {
              name: "caffeine_cups",
              value: "3",
              reason: "Mentioned 3 coffees",
            },
          ],
        }),
      });
    });

    await checkInPage.goto();
    await checkInPage.enterQuickUpdate(noteText);
    const reviewDialog = await checkInPage.openQuickUpdateReview();

    // Only extracted fields appear in the modal; unextracted noise and silent factors stay hidden.
    await expect(reviewDialog.getByLabel("Head status")).toHaveValue("migraine");
    await expect(reviewDialog.getByLabel("Pain severity (1 to 10)")).toHaveValue(
      "9",
    );
    await expect(reviewDialog.getByLabel("Nausea")).toBeChecked();
    await expect(reviewDialog.getByLabel("Sleep (hours)")).toHaveValue("3");
    await expect(reviewDialog.getByLabel("Bedtime (approx.)")).toHaveCount(0);
    await expect(reviewDialog.getByText("caffeine_cups")).toHaveCount(0);

    // Adjust pain severity and clear the unwanted 0L water guess before saving.
    await reviewDialog.getByLabel("Pain severity (1 to 10)").fill("8");
    await reviewDialog.getByLabel("Water / fluids (litres)").fill("");
    await reviewDialog
      .getByRole("button", { name: "Confirm and save" })
      .click();

    await expect(reviewDialog).toBeHidden();
    await checkInPage.expectSavedStatus();

    const todayCard = checkInPage.todayCards.first();
    await expect(todayCard).toContainText("Migraine (8/10)");
    await expect(todayCard).toContainText("Nausea");
    await expect(todayCard).toContainText("Sleep: 3h");
    await expect(todayCard).not.toContainText("Water:");
    await expect(todayCard).toContainText(`Note: ${noteText}`);

    await checkInPage.navigateToDashboard();
    await dashboardPage.waitUntilReady();
    await expect(dashboardPage.historyCards).toHaveCount(1);
    await expect(dashboardPage.historyCards.first()).toContainText(
      "Migraine (8/10)",
    );
  });
});
