"use client";

import { useId } from "react";

import { RangeField, TextField } from "@/components/form/FormFields";

type PainSeverityFieldProps =
  | {
      variant?: "range";
      value: number;
      onChange: (severity: number) => void;
    }
  | {
      variant: "number";
      value: string;
      onChange: (severity: string) => void;
    };

export function PainSeverityField(props: PainSeverityFieldProps) {
  const fieldId = useId();

  if (props.variant === "number") {
    return (
      <TextField
        id={fieldId}
        label="Pain severity (1 to 10)"
        type="number"
        min={1}
        max={10}
        step={1}
        value={props.value}
        onChange={props.onChange}
      />
    );
  }

  return (
    <RangeField
      id="pain-severity-input"
      label="Pain severity (1 to 10)"
      min={1}
      max={10}
      value={props.value}
      readout={`${props.value} / 10`}
      valueText={`${props.value} out of 10`}
      onChange={props.onChange}
    />
  );
}
