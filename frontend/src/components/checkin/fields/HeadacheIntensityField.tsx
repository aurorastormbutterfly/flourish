"use client";

import { RadioGroupField, type SelectOption } from "@/components/form/FormFields";
import type { HeadacheIntensity } from "@/lib/checkinTypes";

export const HEADACHE_INTENSITY_OPTIONS: ReadonlyArray<
  SelectOption<HeadacheIntensity>
> = [
  { value: "light", label: "Light" },
  { value: "medium", label: "Medium" },
  { value: "severe", label: "Severe" },
];

interface HeadacheIntensityFieldProps {
  value: HeadacheIntensity;
  onChange: (intensity: HeadacheIntensity) => void;
}

export function HeadacheIntensityField({
  value,
  onChange,
}: HeadacheIntensityFieldProps) {
  return (
    <RadioGroupField
      legend="Headache intensity"
      name="headacheIntensity"
      value={value}
      options={HEADACHE_INTENSITY_OPTIONS}
      onChange={onChange}
    />
  );
}
