"use client";

import { useId } from "react";

import { SelectField, type SelectOption } from "@/components/form/FormFields";
import type { EpisodeStatus } from "@/lib/checkinTypes";
import styles from "../../CheckInForm.module.scss";

const HEAD_STATUS_OPTIONS: ReadonlyArray<SelectOption<EpisodeStatus>> = [
  { value: "crystal_clear", label: "Crystal clear" },
  { value: "headache", label: "Headache" },
  { value: "migraine", label: "Migraine" },
];

interface HeadStatusFieldProps {
  value: EpisodeStatus | null;
  variant?: "buttons" | "select";
  onChange: (nextStatus: EpisodeStatus | null) => void;
}

export function HeadStatusField({
  value,
  variant = "buttons",
  onChange,
}: HeadStatusFieldProps) {
  const selectId = useId();

  if (variant === "select") {
    return (
      <SelectField<EpisodeStatus | "">
        id={selectId}
        label="Head status"
        value={value ?? ""}
        options={HEAD_STATUS_OPTIONS}
        placeholderOption="Not recorded"
        onChange={(nextStatus) =>
          onChange(nextStatus === "" ? null : nextStatus)
        }
      />
    );
  }

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>How is your head today?</legend>
      <div className={styles.choiceGrid}>
        {HEAD_STATUS_OPTIONS.map((option) => {
          const isSelected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={isSelected}
              className={`${styles.choiceButton} ${isSelected ? styles.choiceButtonActive : ""}`}
              onClick={() => onChange(isSelected ? null : option.value)}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
