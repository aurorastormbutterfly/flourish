import { expect, type Locator, type Page } from "@playwright/test";

export type MealTypeOption = "breakfast" | "brunch" | "lunch" | "dinner" | "snack";
export type MealUpdateModeOption = "add" | "replace";
export type StressLevelOption = "low" | "moderate" | "high";

export interface NewMealInput {
  type: MealTypeOption;
  time?: string;
  food: string;
}

export interface UpdateExistingMealInput {
  targetMealIndex?: number;
  updateMode?: MealUpdateModeOption;
  time?: string;
  food: string;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export class CheckInPage {
  readonly checkInSection: Locator;
  readonly todayLogSection: Locator;
  readonly todayCards: Locator;

  constructor(private readonly page: Page) {
    this.checkInSection = page.getByRole("region", { name: "Log a check-in" });
    this.todayLogSection = page.getByRole("region", { name: "Today's log" });
    this.todayCards = this.todayLogSection.locator(":scope > ul > li");
  }

  async goto(): Promise<void> {
    await this.page.goto("/checkin");
    await this.waitUntilReady();
  }

  async expectSignedIn(displayName?: string): Promise<void> {
    await expect(this.page).toHaveURL(/\/checkin/);
    const expectedGreeting = displayName?.trim().split(/\s+/)[0];
    const headingPattern = expectedGreeting
      ? new RegExp(`^Welcome, ${escapeRegExp(expectedGreeting)}$`, "i")
      : /^Welcome,/i;
    await expect(
      this.page.getByRole("heading", { name: headingPattern }),
    ).toBeVisible();
  }

  async waitUntilReady(displayName?: string): Promise<void> {
    await this.expectSignedIn(displayName);
    await expect(
      this.todayLogSection.getByText("Loading your check-ins..."),
    ).toBeHidden();
  }

  async navigateToDashboard(): Promise<void> {
    await this.page.getByRole("link", { name: "Dashboard", exact: true }).click();
    await expect(this.page).toHaveURL(/\/dashboard/);
  }

  async openManualSection(sectionLabel: string): Promise<void> {
    const chip = this.checkInSection.getByRole("button", {
      name: sectionLabel,
      exact: true,
    });
    const isPressed = await chip.getAttribute("aria-pressed");
    if (isPressed !== "true") {
      await chip.click();
    }
  }

  async fillSleepHours(hours: string): Promise<void> {
    await this.openManualSection("Sleep");
    await this.checkInSection.getByLabel("Sleep (hours)").fill(hours);
  }

  async fillBedtime(time: string): Promise<void> {
    await this.openManualSection("Sleep");
    await this.checkInSection.getByLabel("Bedtime (approx.)").fill(time);
  }

  async fillWaterLitres(litres: string): Promise<void> {
    await this.openManualSection("Movement & hydration");
    await this.checkInSection.getByLabel("Water / fluids (litres)").fill(litres);
  }

  async selectStressLevel(level: StressLevelOption): Promise<void> {
    await this.openManualSection("Day & cycle");
    await this.checkInSection.getByLabel("Stress level").selectOption(level);
  }

  async addNewMeal(input: NewMealInput): Promise<void> {
    await this.openManualSection("Meals");
    await this.checkInSection
      .getByRole("button", { name: "+ Log meal" })
      .click();
    await this.checkInSection
      .getByLabel("Meal type")
      .last()
      .selectOption(input.type);
    if (input.time !== undefined) {
      await this.checkInSection.getByLabel("Meal time").last().fill(input.time);
    }
    await this.checkInSection.getByLabel("Food eaten").last().fill(input.food);
  }

  async addUpdateExistingMeal(input: UpdateExistingMealInput): Promise<void> {
    const targetMealIndex = input.targetMealIndex ?? 0;
    const updateMode = input.updateMode ?? "add";

    await this.openManualSection("Meals");
    await this.checkInSection
      .getByRole("button", { name: "+ Log meal" })
      .click();
    await this.checkInSection.getByLabel("Update existing meal").last().check();
    await this.checkInSection
      .getByLabel("Which meal")
      .last()
      .selectOption(String(targetMealIndex));
    await this.checkInSection
      .getByLabel("Update action")
      .last()
      .selectOption(updateMode);
    if (input.time !== undefined) {
      await this.checkInSection.getByLabel("Meal time").last().fill(input.time);
    }
    await this.checkInSection.getByLabel("Food eaten").last().fill(input.food);
  }

  async submitCheckIn(): Promise<void> {
    await this.checkInSection
      .getByRole("button", { name: "Save check-in" })
      .click();
  }

  async enterQuickUpdate(noteText: string): Promise<void> {
    await this.checkInSection.getByLabel("Quick update").fill(noteText);
  }

  async openQuickUpdateReview(): Promise<Locator> {
    await this.checkInSection
      .getByRole("button", { name: "Review & log" })
      .click();
    const dialog = this.page.getByRole("dialog", {
      name: /Review extracted details/i,
    });
    await expect(dialog).toBeVisible();
    return dialog;
  }

  async expectSavedStatus(): Promise<void> {
    await expect(this.checkInSection.getByRole("status")).toHaveText(
      "Check-in saved.",
    );
  }

  async expectEmptyTodayLog(): Promise<void> {
    await expect(
      this.todayLogSection.getByText(/Nothing logged yet today\./i),
    ).toBeVisible();
  }

  async confirmDuplicateMealModal(
    mealLabel: string,
    action: "add_to_existing" | "keep_separate",
  ): Promise<void> {
    const dialog = this.page.getByRole("dialog", {
      name: new RegExp(
        `You already logged ${escapeRegExp(mealLabel)} today`,
        "i",
      ),
    });
    await expect(dialog).toBeVisible();

    const buttonName =
      action === "add_to_existing"
        ? new RegExp(`Add to existing ${escapeRegExp(mealLabel)}`, "i")
        : /Log as separate meal/i;

    await dialog.getByRole("button", { name: buttonName }).click();
    await expect(dialog).toBeHidden();
  }

  async confirmReplaceConflictModal(
    expectedSnippets: ReadonlyArray<string> = [],
  ): Promise<void> {
    const dialog = this.page.getByRole("dialog", {
      name: /Replace existing values for today\?/i,
    });
    await expect(dialog).toBeVisible();
    for (const snippet of expectedSnippets) {
      await expect(dialog).toContainText(snippet);
    }
    await dialog
      .getByRole("button", { name: "Replace existing values" })
      .click();
    await expect(dialog).toBeHidden();
  }
}
