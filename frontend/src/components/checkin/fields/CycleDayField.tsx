"use client";

import { useId } from "react";

import { Button, TextField } from "@/components/form/FormFields";
import fieldStyles from "@/components/form/FormFields.module.scss";
import styles from "../../CheckInForm.module.scss";

interface CycleDayFieldProps {
  value: string;
  onChange: (value: string) => void;
  showResetButton?: boolean;
}

export function CycleDayField({
  value,
  onChange,
  showResetButton = false,
}: CycleDayFieldProps) {
  const inputId = useId();

  if (!showResetButton) {
    return (
      <TextField
        id={inputId}
        label="Cycle day"
        type="number"
        min={1}
        max={40}
        step={1}
        value={value}
        onChange={onChange}
      />
    );
  }

  return (
    <div className={`${fieldStyles.field} ${fieldStyles.fullWidth}`}>
      <label htmlFor={inputId} className={fieldStyles.label}>
        Cycle day
      </label>
      <div className={styles.cycleRow}>
        <input
          id={inputId}
          type="number"
          min={1}
          max={40}
          step={1}
          className={`${fieldStyles.input} ${styles.cycleInput}`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <Button variant="secondary" onClick={() => onChange("1")}>
          Started period (Day 1)
        </Button>
      </div>
    </div>
  );
}
