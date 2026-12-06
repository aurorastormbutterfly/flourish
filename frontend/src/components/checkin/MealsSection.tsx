"use client";

import {
  Button,
  CheckboxField,
  SelectField,
  TextField,
  type SelectOption,
} from "@/components/form/FormFields";
import { createEmptyMeal } from "@/lib/checkinDraft";
import {
  formatMealOptionLabel,
  type LoggedMeal,
  type MealDraft,
} from "@/lib/meals";
import styles from "../CheckInForm.module.scss";
import { MEAL_TYPE_OPTIONS, MEAL_UPDATE_MODE_OPTIONS } from "./checkinOptions";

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
          <div key={meal.id} className={styles.subCard}>
            {todayMeals.length > 0 && (
              <CheckboxField
                label="Update existing meal"
                checked={meal.updateExisting}
                fullWidth
                onChange={(updateExisting) =>
                  updateMeal(meal.id, { updateExisting })
                }
              />
            )}

            {meal.updateExisting && todayMeals.length > 0 ? (
              <>
                <SelectField
                  id={`meal-target-${meal.id}`}
                  label="Which meal"
                  value={String(meal.targetMealIndex)}
                  options={existingMealOptions}
                  onChange={(value) =>
                    updateMeal(meal.id, { targetMealIndex: Number(value) })
                  }
                />
                <SelectField
                  id={`meal-update-mode-${meal.id}`}
                  label="Update action"
                  value={meal.updateMode}
                  options={MEAL_UPDATE_MODE_OPTIONS}
                  onChange={(updateMode) => updateMeal(meal.id, { updateMode })}
                />
              </>
            ) : (
              <SelectField
                id={`meal-type-${meal.id}`}
                label="Meal type"
                value={meal.type}
                options={MEAL_TYPE_OPTIONS}
                onChange={(type) => updateMeal(meal.id, { type })}
              />
            )}

            <TextField
              id={`meal-time-${meal.id}`}
              label="Meal time"
              type="time"
              value={meal.time}
              onChange={(time) => updateMeal(meal.id, { time })}
            />

            <TextField
              id={`meal-food-${meal.id}`}
              label="Food eaten"
              placeholder="e.g. Porridge and berries"
              fullWidth
              value={meal.food}
              onChange={(food) => updateMeal(meal.id, { food })}
            />

            <Button
              variant="danger"
              onClick={() =>
                onChangeMeals(meals.filter((item) => item.id !== meal.id))
              }
            >
              Remove meal
            </Button>
          </div>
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
