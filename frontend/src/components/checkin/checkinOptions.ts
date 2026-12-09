import type { SelectOption } from "@/components/form/FormFields";
import type { EpisodeStatus, MedicationCategory } from "@/lib/checkins";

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

const CONFLICT_FIELD_LABELS: Record<string, string> = {
  episode_status: "Head status",
  intensity: "Headache intensity",
  sleep_hours: "Sleep (hours)",
  bedtime: "Bedtime (approx.)",
  woke_in_night: "Woke up in the night",
  night_wakeups: "Approx. times woken",
  water_litres: "Water / fluids (litres)",
  exercise_aerobic_mins: "Aerobic / cardio (mins)",
  exercise_anaerobic_mins: "Anaerobic / strength & stretching (mins)",
  duration_hours: "Duration (hours)",
  duration_pre_meds_hours: "Duration before meds (hours)",
  duration_post_meds_hours: "Duration after meds (hours)",
};

export function getCheckInFieldLabel(apiFieldName: string): string {
  const knownLabel = CONFLICT_FIELD_LABELS[apiFieldName];
  if (knownLabel !== undefined) {
    return knownLabel;
  }
  const spaced = apiFieldName.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
