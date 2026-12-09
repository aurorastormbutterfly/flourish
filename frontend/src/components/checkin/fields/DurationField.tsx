"use client";

import { TextField } from "@/components/form/FormFields";

interface DurationFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export function DurationField({
  id,
  label,
  value,
  onChange,
}: DurationFieldProps) {
  return (
    <TextField
      id={id}
      label={label}
      type="number"
      min={0}
      max={168}
      step={0.25}
      value={value}
      onChange={onChange}
    />
  );
}
