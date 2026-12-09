import type { MedicationCategory } from "@/lib/checkinTypes";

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
