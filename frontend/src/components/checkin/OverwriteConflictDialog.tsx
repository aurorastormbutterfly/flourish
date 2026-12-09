"use client";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/form/FormFields";
import type { FieldConflict } from "@/lib/checkinTypes";
import styles from "../CheckInForm.module.scss";

const FIELD_LABELS: Record<string, string> = {
  episode_status: "Head status",
  intensity: "Headache intensity",
  sleep_hours: "Sleep (hours)",
  bedtime: "Bedtime (approx.)",
  woke_in_night: "Woke up in the night",
  night_wakeups: "Approx. times woken",
  water_litres: "Water / fluids (litres)",
  exercise_aerobic_mins: "Aerobic / cardio (mins)",
  exercise_anaerobic_mins: "Anaerobic / strength & stretching (mins)",
  duration_hours: "Duration (hours)",
  duration_pre_meds_hours: "Duration before meds (hours)",
  duration_post_meds_hours: "Duration after meds (hours)",
};

function formatSnakeCaseLabel(rawText: string): string {
  const spaced = rawText.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function getFieldLabel(apiFieldName: string): string {
  return FIELD_LABELS[apiFieldName] ?? formatSnakeCaseLabel(apiFieldName);
}

function formatConflictValue(value: unknown): string {
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  if (typeof value === "string") {
    return formatSnakeCaseLabel(value);
  }
  if (typeof value === "number") {
    return String(value);
  }
  if (value && typeof value === "object") {
    return "saved details";
  }
  return String(value);
}

interface OverwriteConflictDialogProps {
  conflicts: FieldConflict[];
  isSubmitting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function OverwriteConflictDialog({
  conflicts,
  isSubmitting,
  onConfirm,
  onCancel,
}: OverwriteConflictDialogProps) {
  return (
    <ConfirmDialog
      title="Replace existing values for today?"
      onCancel={onCancel}
      actions={
        <>
          <Button
            variant="primary"
            disabled={isSubmitting}
            onClick={onConfirm}
          >
            Replace existing values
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
      <p>Today already has values for these fields:</p>
      <ul className={styles.conflictList}>
        {conflicts.map((conflict) => (
          <li key={conflict.field}>
            <strong>{getFieldLabel(conflict.field)}:</strong> currently{" "}
            {formatConflictValue(conflict.existing_value)}, new value{" "}
            {formatConflictValue(conflict.incoming_value)}
          </li>
        ))}
      </ul>
    </ConfirmDialog>
  );
}
