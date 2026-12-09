"use client";

import { CheckboxField } from "@/components/form/FormFields";

interface WokeInNightFieldProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function WokeInNightField({ checked, onChange }: WokeInNightFieldProps) {
  return (
    <CheckboxField
      label="Woke up in the night"
      checked={checked}
      alignEnd
      onChange={onChange}
    />
  );
}
