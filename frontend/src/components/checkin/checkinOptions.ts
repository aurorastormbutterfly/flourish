import type { SelectOption } from "@/components/form/FormFields";
import type { EpisodeStatus, MedicationCategory } from "@/lib/checkinTypes";

export type SleepQuality = "" | "none" | "poor" | "ok" | "good";
export type ExerciseIntensity = "" | "light" | "moderate" | "intense";
export type DayType = "" | "work_day" | "day_off";
export type StressLevel = "" | "low" | "moderate" | "high";
export type MedicationResponse = "unsure" | "yes" | "no";
export type MigraineFlagKey = "withAura" | "nausea" | "vomiting";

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

export const MIGRAINE_SYMPTOM_FLAGS: ReadonlyArray<{
  key: MigraineFlagKey;
  label: string;
}> = [
  { key: "withAura", label: "With aura" },
  { key: "nausea", label: "Nausea" },
  { key: "vomiting", label: "Vomiting" },
];
