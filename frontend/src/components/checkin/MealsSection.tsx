"use client";

import { MealCard } from "@/components/checkin/fields/MealCard";
import { Button, type SelectOption } from "@/components/form/FormFields";
import { createEmptyMeal } from "@/lib/checkinDraft";
import {
  formatMealOptionLabel,
  type LoggedMeal,
  type MealDraft,
} from "@/lib/meals";
import styles from "../CheckInForm.module.scss";

interface MealsSectionProps {
  meals: MealDraft[];
  todayMeals: LoggedMeal[];
  onChangeMeals: (nextMeals: MealDraft[]) => void;
}

export function MealsSection({
  meals,
  todayMeals,
  onChangeMeals,
}: MealsSectionProps) {
  const existingMealOptions: ReadonlyArray<SelectOption<string>> =
    todayMeals.map((existingMeal, index) => ({
      value: String(index),
      label: formatMealOptionLabel(existingMeal),
    }));

  function updateMeal(mealId: string, patch: Partial<MealDraft>) {
    onChangeMeals(
      meals.map((meal) => (meal.id === mealId ? { ...meal, ...patch } : meal)),
    );
  }

  return (
    <div className={styles.dailyGroup}>
      <span className={styles.groupTitle}>Meals</span>
      <div className={styles.subList}>
        {meals.map((meal) => (
          <MealCard
            key={meal.id}
            meal={meal}
            idPrefix=""
            className={styles.subCard}
            existingMealOptions={existingMealOptions}
            removeLabel="Remove meal"
            onChange={(patch) => updateMeal(meal.id, patch)}
            onRemove={() =>
              onChangeMeals(meals.filter((item) => item.id !== meal.id))
            }
          />
        ))}

        <Button
          variant="secondary"
          onClick={() => onChangeMeals([...meals, createEmptyMeal()])}
        >
          + Log meal
        </Button>
      </div>
    </div>
  );
}
