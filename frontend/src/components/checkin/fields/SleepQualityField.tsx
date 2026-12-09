"use client";

import type { SleepQuality } from "@/components/checkin/checkinOptions";
import { SelectField, type SelectOption } from "@/components/form/FormFields";

const SLEEP_QUALITY_OPTIONS: ReadonlyArray<
  SelectOption<Exclude<SleepQuality, "">>
> = [
  { value: "none", label: "None" },
  { value: "poor", label: "Poor" },
  { value: "ok", label: "OK" },
  { value: "good", label: "Good" },
];

interface SleepQualityFieldProps {
  idPrefix?: string;
  value: SleepQuality;
  onChange: (value: SleepQuality) => void;
}

export function SleepQualityField({
  idPrefix = "",
  value,
  onChange,
}: SleepQualityFieldProps) {
  return (
    <SelectField<SleepQuality>
      id={`${idPrefix}sleep-quality-select`}
      label="Sleep quality"
      value={value}
      options={SLEEP_QUALITY_OPTIONS}
      placeholderOption="Select quality"
      onChange={onChange}
    />
  );
}
