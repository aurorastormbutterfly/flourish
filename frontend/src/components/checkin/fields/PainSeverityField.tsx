"use client";

import { RangeField } from "@/components/form/FormFields";

interface PainSeverityFieldProps {
  value: number;
  onChange: (severity: number) => void;
}

export function PainSeverityField({ value, onChange }: PainSeverityFieldProps) {
  return (
    <RangeField
      id="pain-severity-input"
      label="Pain severity (1 to 10)"
      min={1}
      max={10}
      value={value}
      readout={`${value} / 10`}
      valueText={`${value} out of 10`}
      onChange={onChange}
    />
  );
}
