"use client";

import type { ExerciseIntensity } from "@/components/checkin/checkinOptions";
import { SelectField, type SelectOption } from "@/components/form/FormFields";

const EXERCISE_INTENSITY_OPTIONS: ReadonlyArray<
  SelectOption<Exclude<ExerciseIntensity, "">>
> = [
  { value: "light", label: "Light" },
  { value: "moderate", label: "Moderate" },
  { value: "intense", label: "Intense" },
];

interface ExerciseIntensityFieldProps {
  idPrefix?: string;
  value: ExerciseIntensity;
  onChange: (value: ExerciseIntensity) => void;
}

export function ExerciseIntensityField({
  idPrefix = "",
  value,
  onChange,
}: ExerciseIntensityFieldProps) {
  return (
    <SelectField<ExerciseIntensity>
      id={`${idPrefix}exercise-intensity-select`}
      label="Exercise intensity"
      value={value}
      options={EXERCISE_INTENSITY_OPTIONS}
      placeholderOption="Select intensity"
      onChange={onChange}
    />
  );
}
