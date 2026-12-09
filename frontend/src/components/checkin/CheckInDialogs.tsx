"use client";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/form/FormFields";
import type { FieldConflict } from "@/lib/checkins";
import { formatMealTypeLabel, type DuplicateMealMatch } from "@/lib/meals";
import styles from "../CheckInForm.module.scss";
import { getCheckInFieldLabel } from "./checkinOptions";

function formatConflictValue(value: unknown): string {
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  if (typeof value === "string") {
    const spaced = value.replace(/_/g, " ");
    return spaced.charAt(0).toUpperCase() + spaced.slice(1);
  }
  if (typeof value === "number") {
    return String(value);
  }
  if (value && typeof value === "object") {
    return "saved details";
  }
  return String(value);
}

interface CheckInDialogsProps {
  pendingMealMatch: DuplicateMealMatch | null;
  pendingConflicts: FieldConflict[];
  isSubmitting: boolean;
  onResolveMeal: (resolution: "add_to_existing" | "keep_separate") => void;
  onCancelMeal: () => void;
  onConfirmReplace: () => void;
  onCancelReplace: () => void;
}

export function CheckInDialogs({
  pendingMealMatch,
  pendingConflicts,
  isSubmitting,
  onResolveMeal,
  onCancelMeal,
  onConfirmReplace,
  onCancelReplace,
}: CheckInDialogsProps) {
  return (
    <>
      {pendingMealMatch !== null && (
        <ConfirmDialog
          title={`You already logged ${formatMealTypeLabel(pendingMealMatch.existingMeal.type)} today`}
          onCancel={onCancelMeal}
          actions={
            <>
              <Button
                variant="primary"
                disabled={isSubmitting}
                onClick={() => onResolveMeal("add_to_existing")}
              >
                Add to existing{" "}
                {formatMealTypeLabel(pendingMealMatch.existingMeal.type)}
              </Button>
              <Button
                variant="secondary"
                disabled={isSubmitting}
                onClick={() => onResolveMeal("keep_separate")}
              >
                Log as separate meal
              </Button>
              <Button
                variant="secondary"
                disabled={isSubmitting}
                onClick={onCancelMeal}
              >
                Cancel
              </Button>
            </>
          }
        >
          <p>
            Today&apos;s{" "}
            {formatMealTypeLabel(pendingMealMatch.existingMeal.type)} currently
            has: <strong>{pendingMealMatch.existingMeal.food}</strong>.
          </p>
          <p>
            Would you like to add{" "}
            <strong>{pendingMealMatch.incomingFood}</strong> to that meal, or
            record it as a separate entry?
          </p>
        </ConfirmDialog>
      )}

      {pendingConflicts.length > 0 && (
        <ConfirmDialog
          title="Replace existing values for today?"
          onCancel={onCancelReplace}
          actions={
            <>
              <Button
                variant="primary"
                disabled={isSubmitting}
                onClick={onConfirmReplace}
              >
                Replace existing values
              </Button>
              <Button
                variant="secondary"
                disabled={isSubmitting}
                onClick={onCancelReplace}
              >
                Cancel
              </Button>
            </>
          }
        >
          <p>Today already has values for these fields:</p>
          <ul className={styles.conflictList}>
            {pendingConflicts.map((conflict) => (
              <li key={conflict.field}>
                <strong>{getCheckInFieldLabel(conflict.field)}:</strong>{" "}
                currently{" "}
                {formatConflictValue(conflict.existing_value)}, new value{" "}
                {formatConflictValue(conflict.incoming_value)}
              </li>
            ))}
          </ul>
        </ConfirmDialog>
      )}
    </>
  );
}
