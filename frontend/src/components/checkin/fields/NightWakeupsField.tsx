"use client";

import { TextField } from "@/components/form/FormFields";

interface NightWakeupsFieldProps {
  idPrefix?: string;
  value: string;
  onChange: (value: string) => void;
}

export function NightWakeupsField({
  idPrefix = "",
  value,
  onChange,
}: NightWakeupsFieldProps) {
  return (
    <TextField
      id={`${idPrefix}night-wakeups-input`}
      label="Approx. times woken"
      type="number"
      min={1}
      max={20}
      step={1}
      value={value}
      onChange={onChange}
    />
  );
}
