"use client";

import { useId } from "react";

import { TextField } from "@/components/form/FormFields";

interface ExerciseDurationFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export function ExerciseDurationField({
  label,
  value,
  onChange,
}: ExerciseDurationFieldProps) {
  const inputId = useId();

  return (
    <TextField
      id={inputId}
      label={label}
      type="number"
      min={0}
      max={600}
      step={5}
      value={value}
      onChange={onChange}
    />
  );
}
