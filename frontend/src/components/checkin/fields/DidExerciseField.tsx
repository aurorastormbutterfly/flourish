"use client";

import { CheckboxField } from "@/components/form/FormFields";

interface DidExerciseFieldProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function DidExerciseField({ checked, onChange }: DidExerciseFieldProps) {
  return (
    <CheckboxField
      label="I exercised today"
      checked={checked}
      alignEnd
      onChange={onChange}
    />
  );
}
