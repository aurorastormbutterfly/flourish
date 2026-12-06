import { describe, expect, it } from "vitest";

import {
  buildMergedMealsForSubmission,
  findDuplicateMealTypeMatch,
  type LoggedMeal,
  type MealDraft,
} from "./meals";

describe("meal merging helpers", () => {
  const existingBreakfast: LoggedMeal = {
    type: "breakfast",
    time: "08:00",
    food: "Toast",
  };

  it("appends food onto an existing meal and preserves its original time when left blank", () => {
    const drafts: MealDraft[] = [
      {
        id: "meal-1",
        type: "breakfast",
        time: "",
        food: "Orange juice",
        updateExisting: true,
        targetMealIndex: 0,
        updateMode: "add",
      },
    ];

    const result = buildMergedMealsForSubmission([existingBreakfast], drafts);

    expect(result.mealsMode).toBe("replace");
    expect(result.meals).toEqual([
      { type: "breakfast", time: "08:00", food: "Toast, Orange juice" },
    ]);
  });

  it("replaces an existing meal and preserves its original time when time is left blank", () => {
    const drafts: MealDraft[] = [
      {
        id: "meal-1",
        type: "breakfast",
        time: "",
        food: "Porridge",
        updateExisting: true,
        targetMealIndex: 0,
        updateMode: "replace",
      },
    ];

    const result = buildMergedMealsForSubmission([existingBreakfast], drafts);

    expect(result.mealsMode).toBe("replace");
    expect(result.meals).toEqual([
      { type: "breakfast", time: "08:00", food: "Porridge" },
    ]);
  });

  it("flags a duplicate non-snack meal type only when updateExisting is false, and allows multiple snacks", () => {
    const duplicateBreakfast: MealDraft[] = [
      {
        id: "meal-1",
        type: "breakfast",
        time: "",
        food: "Orange juice",
        updateExisting: false,
        targetMealIndex: 0,
        updateMode: "add",
      },
    ];
    const match = findDuplicateMealTypeMatch(
      [existingBreakfast],
      duplicateBreakfast,
    );
    expect(match).toEqual({
      draftId: "meal-1",
      existingIndex: 0,
      existingMeal: existingBreakfast,
      incomingFood: "Orange juice",
    });

    const explicitUpdate: MealDraft[] = [
      { ...duplicateBreakfast[0], updateExisting: true },
    ];
    expect(
      findDuplicateMealTypeMatch([existingBreakfast], explicitUpdate),
    ).toBeNull();

    const existingSnack: LoggedMeal = {
      type: "snack",
      time: "10:30",
      food: "Apple",
    };
    const secondSnack: MealDraft[] = [
      {
        id: "meal-2",
        type: "snack",
        time: "15:30",
        food: "Almonds",
        updateExisting: false,
        targetMealIndex: 0,
        updateMode: "add",
      },
    ];
    expect(
      findDuplicateMealTypeMatch([existingSnack], secondSnack),
    ).toBeNull();
  });
});
