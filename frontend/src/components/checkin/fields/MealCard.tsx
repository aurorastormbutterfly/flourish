"use client";

import {
  Button,
  CheckboxField,
  SelectField,
  TextField,
  type SelectOption,
} from "@/components/form/FormFields";
import type { MealDraft, MealType, MealUpdateMode } from "@/lib/meals";

const MEAL_TYPE_OPTIONS: ReadonlyArray<SelectOption<MealType>> = [
  { value: "breakfast", label: "Breakfast" },
  { value: "brunch", label: "Brunch" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
];

const MEAL_UPDATE_MODE_OPTIONS: ReadonlyArray<SelectOption<MealUpdateMode>> = [
  { value: "add", label: "Add to meal" },
  { value: "replace", label: "Replace meal" },
];

interface MealCardProps {
  meal: MealDraft;
  idPrefix: string;
  className: string;
  existingMealOptions?: ReadonlyArray<SelectOption<string>>;
  removeLabel?: string;
  onChange: (patch: Partial<MealDraft>) => void;
  onRemove: () => void;
}

export function MealCard({
  meal,
  idPrefix,
  className,
  existingMealOptions = [],
  removeLabel = "Remove",
  onChange,
  onRemove,
}: MealCardProps) {
  const canUpdateExisting = existingMealOptions.length > 0;

  return (
    <div className={className}>
      {canUpdateExisting && (
        <CheckboxField
          label="Update existing meal"
          checked={meal.updateExisting}
          fullWidth
          onChange={(updateExisting) => onChange({ updateExisting })}
        />
      )}

      {meal.updateExisting && canUpdateExisting ? (
        <>
          <SelectField
            id={`${idPrefix}meal-target-${meal.id}`}
            label="Which meal"
            value={String(meal.targetMealIndex)}
            options={existingMealOptions}
            onChange={(value) => onChange({ targetMealIndex: Number(value) })}
          />
          <SelectField
            id={`${idPrefix}meal-update-mode-${meal.id}`}
            label="Update action"
            value={meal.updateMode}
            options={MEAL_UPDATE_MODE_OPTIONS}
            onChange={(updateMode) => onChange({ updateMode })}
          />
        </>
      ) : (
        <SelectField<MealType>
          id={`${idPrefix}meal-type-${meal.id}`}
          label="Meal type"
          value={meal.type}
          options={MEAL_TYPE_OPTIONS}
          onChange={(type) => onChange({ type })}
        />
      )}

      <TextField
        id={`${idPrefix}meal-time-${meal.id}`}
        label="Meal time"
        type="time"
        value={meal.time}
        onChange={(time) => onChange({ time })}
      />

      <TextField
        id={`${idPrefix}meal-food-${meal.id}`}
        label="Food eaten"
        placeholder="e.g. Porridge and berries"
        fullWidth
        value={meal.food}
        onChange={(food) => onChange({ food })}
      />

      <Button variant="danger" onClick={onRemove}>
        {removeLabel}
      </Button>
    </div>
  );
}
