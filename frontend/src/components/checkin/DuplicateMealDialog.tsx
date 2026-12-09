"use client";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/form/FormFields";
import { formatMealTypeLabel, type DuplicateMealMatch } from "@/lib/meals";

interface DuplicateMealDialogProps {
  mealMatch: DuplicateMealMatch;
  isSubmitting: boolean;
  onResolve: (resolution: "add_to_existing" | "keep_separate") => void;
  onCancel: () => void;
}

export function DuplicateMealDialog({
  mealMatch,
  isSubmitting,
  onResolve,
  onCancel,
}: DuplicateMealDialogProps) {
  const mealTypeLabel = formatMealTypeLabel(mealMatch.existingMeal.type);

  return (
    <ConfirmDialog
      title={`You already logged ${mealTypeLabel} today`}
      onCancel={onCancel}
      actions={
        <>
          <Button
            variant="primary"
            disabled={isSubmitting}
            onClick={() => onResolve("add_to_existing")}
          >
            Add to existing {mealTypeLabel}
          </Button>
          <Button
            variant="secondary"
            disabled={isSubmitting}
            onClick={() => onResolve("keep_separate")}
          >
            Log as separate meal
          </Button>
          <Button
            variant="secondary"
            disabled={isSubmitting}
            onClick={onCancel}
          >
            Cancel
          </Button>
        </>
      }
    >
      <p>
        Today&apos;s {mealTypeLabel} currently has:{" "}
        <strong>{mealMatch.existingMeal.food}</strong>.
      </p>
      <p>
        Would you like to add <strong>{mealMatch.incomingFood}</strong> to that
        meal, or record it as a separate entry?
      </p>
    </ConfirmDialog>
  );
}
