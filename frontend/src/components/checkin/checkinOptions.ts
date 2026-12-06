import type { SelectOption } from "@/components/form/FormFields";
import type {
  EpisodeStatus,
  HeadacheIntensity,
  MedicationCategory,
} from "@/lib/checkins";
import type { MealType, MealUpdateMode } from "@/lib/meals";

export type SleepQuality = "" | "none" | "poor" | "ok" | "good";
export type ExerciseIntensity = "" | "light" | "moderate" | "intense";
export type DayType = "" | "work_day" | "day_off";
export type StressLevel = "" | "low" | "moderate" | "high";
export type MedicationResponse = "unsure" | "yes" | "no";

export interface MedicationDraft {
  id: string;
  category: MedicationCategory;
  name: string;
  dose: string;
  responsive: MedicationResponse;
}

export interface SymptomDraft {
  id: string;
  key: string;
  value: string;
}

export const HEAD_STATUS_OPTIONS: ReadonlyArray<SelectOption<EpisodeStatus>> = [
  { value: "crystal_clear", label: "Crystal clear" },
  { value: "headache", label: "Headache" },
  { value: "migraine", label: "Migraine" },
];

export const HEADACHE_INTENSITY_OPTIONS: ReadonlyArray<
  SelectOption<HeadacheIntensity>
> = [
  { value: "light", label: "Light" },
  { value: "medium", label: "Medium" },
  { value: "severe", label: "Severe" },
];

export const SLEEP_QUALITY_OPTIONS: ReadonlyArray<
  SelectOption<Exclude<SleepQuality, "">>
> = [
  { value: "none", label: "None" },
  { value: "poor", label: "Poor" },
  { value: "ok", label: "OK" },
  { value: "good", label: "Good" },
];

export const EXERCISE_INTENSITY_OPTIONS: ReadonlyArray<
  SelectOption<Exclude<ExerciseIntensity, "">>
> = [
  { value: "light", label: "Light" },
  { value: "moderate", label: "Moderate" },
  { value: "intense", label: "Intense" },
];

export const MEAL_TYPE_OPTIONS: ReadonlyArray<SelectOption<MealType>> = [
  { value: "breakfast", label: "Breakfast" },
  { value: "brunch", label: "Brunch" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
];

export const MEAL_UPDATE_MODE_OPTIONS: ReadonlyArray<
  SelectOption<MealUpdateMode>
> = [
  { value: "add", label: "Add to meal" },
  { value: "replace", label: "Replace meal" },
];

export const DAY_TYPE_OPTIONS: ReadonlyArray<
  SelectOption<Exclude<DayType, "">>
> = [
  { value: "work_day", label: "Work day" },
  { value: "day_off", label: "Day off" },
];

export const STRESS_LEVEL_OPTIONS: ReadonlyArray<
  SelectOption<Exclude<StressLevel, "">>
> = [
  { value: "low", label: "Low" },
  { value: "moderate", label: "Moderate" },
  { value: "high", label: "High" },
];

export const MEDICATION_RESPONSE_OPTIONS: ReadonlyArray<
  SelectOption<MedicationResponse>
> = [
  { value: "unsure", label: "Not sure" },
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

export const COMMON_PAINKILLERS: readonly string[] = [
  "Paracetamol",
  "Ibuprofen",
  "Aspirin",
  "Codeine",
];
