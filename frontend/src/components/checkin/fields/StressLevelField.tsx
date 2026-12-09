"use client";

import type { StressLevel } from "@/components/checkin/checkinOptions";
import { SelectField, type SelectOption } from "@/components/form/FormFields";

const STRESS_LEVEL_OPTIONS: ReadonlyArray<
  SelectOption<Exclude<StressLevel, "">>
> = [
  { value: "low", label: "Low" },
  { value: "moderate", label: "Moderate" },
  { value: "high", label: "High" },
];

interface StressLevelFieldProps {
  idPrefix?: string;
  value: StressLevel;
  onChange: (value: StressLevel) => void;
}

export function StressLevelField({
  idPrefix = "",
  value,
  onChange,
}: StressLevelFieldProps) {
  return (
    <SelectField<StressLevel>
      id={`${idPrefix}stress-level-select`}
      label="Stress level"
      value={value}
      options={STRESS_LEVEL_OPTIONS}
      placeholderOption="Select stress level"
      onChange={onChange}
    />
  );
}
