"use client";

import type { DayType } from "@/components/checkin/checkinOptions";
import { SelectField, type SelectOption } from "@/components/form/FormFields";

const DAY_TYPE_OPTIONS: ReadonlyArray<SelectOption<Exclude<DayType, "">>> = [
  { value: "work_day", label: "Work day" },
  { value: "day_off", label: "Day off" },
];

interface DayTypeFieldProps {
  idPrefix?: string;
  value: DayType;
  onChange: (value: DayType) => void;
}

export function DayTypeField({
  idPrefix = "",
  value,
  onChange,
}: DayTypeFieldProps) {
  return (
    <SelectField<DayType>
      id={`${idPrefix}day-type-select`}
      label="Day type"
      value={value}
      options={DAY_TYPE_OPTIONS}
      placeholderOption="Select day type"
      onChange={onChange}
    />
  );
}
