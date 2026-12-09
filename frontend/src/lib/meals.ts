import type { CheckInRecord, MealsMergeMode } from "./checkinTypes";

export type MealType = "breakfast" | "brunch" | "lunch" | "dinner" | "snack";
export type MealUpdateMode = "add" | "replace";

export interface LoggedMeal {
  type: MealType;
  time?: string;
  food: string;
}

export interface MealDraft {
  id: string;
  type: MealType;
  time: string;
  food: string;
  updateExisting: boolean;
  targetMealIndex: number;
  updateMode: MealUpdateMode;
}

export interface DuplicateMealMatch {
  draftId: string;
  existingIndex: number;
  existingMeal: LoggedMeal;
  incomingFood: string;
}

const SINGLE_PER_DAY_MEAL_TYPES: ReadonlySet<MealType> = new Set([
  "breakfast",
  "brunch",
  "lunch",
  "dinner",
]);

export function formatMealTypeLabel(mealType: string): string {
  return mealType.charAt(0).toUpperCase() + mealType.slice(1);
}

export function formatMealOptionLabel(meal: LoggedMeal): string {
  const typeLabel = formatMealTypeLabel(meal.type);
  const timePart = meal.time ? ` (${meal.time})` : "";
  return `${typeLabel}${timePart}: ${meal.food}`;
}

function isSameUtcDate(isoTimestamp: string, referenceDate: Date): boolean {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  return (
    parsed.getUTCFullYear() === referenceDate.getUTCFullYear() &&
    parsed.getUTCMonth() === referenceDate.getUTCMonth() &&
    parsed.getUTCDate() === referenceDate.getUTCDate()
  );
}

export function findTodayMeals(
  checkIns: CheckInRecord[],
  referenceDate: Date = new Date(),
): LoggedMeal[] {
  const todayCheckIn = checkIns.find((item) =>
    isSameUtcDate(item.recorded_at, referenceDate),
  );
  const rawMeals = todayCheckIn?.custom_fields?.meals;
  if (!Array.isArray(rawMeals)) {
    return [];
  }

  return rawMeals
    .filter(
      (entry): entry is LoggedMeal =>
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as LoggedMeal).type === "string" &&
        typeof (entry as LoggedMeal).food === "string",
    )
    .map((entry) => ({
      type: entry.type,
      ...(entry.time ? { time: entry.time } : {}),
      food: entry.food,
    }));
}

export function findDuplicateMealTypeMatch(
  todayMeals: LoggedMeal[],
  drafts: MealDraft[],
  ignoredDraftIds: ReadonlySet<string> = new Set(),
): DuplicateMealMatch | null {
  for (const draft of drafts) {
    const trimmedFood = draft.food.trim();
    if (!trimmedFood || draft.updateExisting || ignoredDraftIds.has(draft.id)) {
      continue;
    }
    if (!SINGLE_PER_DAY_MEAL_TYPES.has(draft.type)) {
      continue;
    }
    const existingIndex = todayMeals.findIndex(
      (meal) => meal.type === draft.type,
    );
    if (existingIndex !== -1) {
      return {
        draftId: draft.id,
        existingIndex,
        existingMeal: todayMeals[existingIndex],
        incomingFood: trimmedFood,
      };
    }
  }
  return null;
}

export function buildMergedMealsForSubmission(
  todayMeals: LoggedMeal[],
  drafts: MealDraft[],
): { meals: LoggedMeal[]; mealsMode: MealsMergeMode } {
  const validDrafts = drafts.filter((draft) => draft.food.trim().length > 0);
  if (validDrafts.length === 0) {
    return { meals: [], mealsMode: "append" };
  }

  const modifiesExisting = validDrafts.some((draft) => draft.updateExisting);

  if (!modifiesExisting) {
    return {
      meals: validDrafts.map((draft) => ({
        type: draft.type,
        ...(draft.time.trim() ? { time: draft.time.trim() } : {}),
        food: draft.food.trim(),
      })),
      mealsMode: "append",
    };
  }

  const updatedMeals: LoggedMeal[] = todayMeals.map((meal) => ({ ...meal }));

  for (const draft of validDrafts) {
    const trimmedFood = draft.food.trim();
    const trimmedTime = draft.time.trim();

    if (draft.updateExisting && updatedMeals[draft.targetMealIndex]) {
      const existing = updatedMeals[draft.targetMealIndex];
      const preservedTime = trimmedTime || existing.time;
      const nextFood =
        draft.updateMode === "replace"
          ? trimmedFood
          : `${existing.food}, ${trimmedFood}`;

      updatedMeals[draft.targetMealIndex] = {
        type: existing.type,
        ...(preservedTime ? { time: preservedTime } : {}),
        food: nextFood,
      };
      continue;
    }

    updatedMeals.push({
      type: draft.type,
      ...(trimmedTime ? { time: trimmedTime } : {}),
      food: trimmedFood,
    });
  }

  return {
    meals: updatedMeals,
    mealsMode: "replace",
  };
}
