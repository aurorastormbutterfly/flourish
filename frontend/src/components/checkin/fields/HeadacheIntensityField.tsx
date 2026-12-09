"use client";

import { useId } from "react";

import {
  RadioGroupField,
  SelectField,
  type SelectOption,
} from "@/components/form/FormFields";
import type { HeadacheIntensity } from "@/lib/checkinTypes";

const HEADACHE_INTENSITY_OPTIONS: ReadonlyArray<
  SelectOption<HeadacheIntensity>
> = [
  { value: "light", label: "Light" },
  { value: "medium", label: "Medium" },
  { value: "severe", label: "Severe" },
];

interface HeadacheIntensityFieldProps {
  value: HeadacheIntensity;
  variant?: "radio" | "select";
  onChange: (intensity: HeadacheIntensity) => void;
}

export function HeadacheIntensityField({
  value,
  variant = "radio",
  onChange,
}: HeadacheIntensityFieldProps) {
  const selectId = useId();

  if (variant === "select") {
    return (
      <SelectField<HeadacheIntensity>
        id={selectId}
        label="Headache intensity"
        value={value}
        options={HEADACHE_INTENSITY_OPTIONS}
        onChange={onChange}
      />
    );
  }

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
