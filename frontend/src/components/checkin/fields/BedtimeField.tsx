"use client";

import { TextField } from "@/components/form/FormFields";

interface BedtimeFieldProps {
  idPrefix?: string;
  value: string;
  onChange: (value: string) => void;
}

export function BedtimeField({
  idPrefix = "",
  value,
  onChange,
}: BedtimeFieldProps) {
  return (
    <TextField
      id={`${idPrefix}bedtime-input`}
      label="Bedtime (approx.)"
      type="time"
      value={value}
      onChange={onChange}
    />
  );
}
