"use client";

import { TextField } from "@/components/form/FormFields";

interface SleepHoursFieldProps {
  idPrefix?: string;
  value: string;
  onChange: (value: string) => void;
}

export function SleepHoursField({
  idPrefix = "",
  value,
  onChange,
}: SleepHoursFieldProps) {
  return (
    <TextField
      id={`${idPrefix}sleep-hours-input`}
      label="Sleep (hours)"
      type="number"
      min={0}
      max={24}
      step={0.25}
      value={value}
      onChange={onChange}
    />
  );
}
