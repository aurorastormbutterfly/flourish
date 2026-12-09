"use client";

import { TextField } from "@/components/form/FormFields";

interface WaterLitresFieldProps {
  idPrefix?: string;
  value: string;
  onChange: (value: string) => void;
}

export function WaterLitresField({
  idPrefix = "",
  value,
  onChange,
}: WaterLitresFieldProps) {
  return (
    <TextField
      id={`${idPrefix}water-litres-input`}
      label="Water / fluids (litres)"
      type="number"
      min={0}
      max={10}
      step={0.25}
      value={value}
      onChange={onChange}
    />
  );
}
