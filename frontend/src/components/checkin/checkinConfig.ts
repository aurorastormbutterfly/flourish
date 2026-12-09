import type { SelectOption } from "@/components/form/FormFields";
import type { DailyLogDraft, EpisodeDraft } from "@/lib/checkinDraft";
import {
  DAY_TYPE_OPTIONS,
  EXERCISE_INTENSITY_OPTIONS,
  SLEEP_QUALITY_OPTIONS,
  STRESS_LEVEL_OPTIONS,
} from "./checkinOptions";

export type DailyStringFieldKey = {
  [K in keyof DailyLogDraft]: DailyLogDraft[K] extends string ? K : never;
}[keyof DailyLogDraft];

export type DailyBooleanFieldKey = {
  [K in keyof DailyLogDraft]: DailyLogDraft[K] extends boolean ? K : never;
}[keyof DailyLogDraft];

export type DailyFieldConfig =
  | {
      kind: "number";
      key: DailyStringFieldKey;
      apiField?: string;
      id: string;
      label: string;
      min?: number;
      max?: number;
      step?: number;
      showWhen?: (draft: DailyLogDraft) => boolean;
    }
  | {
      kind: "time";
      key: DailyStringFieldKey;
      apiField?: string;
      id: string;
      label: string;
      showWhen?: (draft: DailyLogDraft) => boolean;
    }
  | {
      kind: "select";
      key: DailyStringFieldKey;
      apiField?: string;
      id: string;
      label: string;
      options: ReadonlyArray<SelectOption<string>>;
      placeholderOption: string;
      showWhen?: (draft: DailyLogDraft) => boolean;
    }
  | {
      kind: "checkbox";
      key: DailyBooleanFieldKey;
      apiField?: string;
      label: string;
      alignEnd?: boolean;
      showWhen?: (draft: DailyLogDraft) => boolean;
    };

export interface DailySectionConfig {
  id: string;
  title: string;
  fields: ReadonlyArray<DailyFieldConfig>;
}

export const DEFAULT_DAILY_SECTIONS: ReadonlyArray<DailySectionConfig> = [
  {
    id: "sleep",
    title: "Sleep",
    fields: [
      {
        kind: "number",
        key: "sleepHours",
        apiField: "sleep_hours",
        id: "sleep-hours-input",
        label: "Sleep (hours)",
        min: 0,
        max: 24,
        step: 0.25,
      },
      {
        kind: "time",
        key: "bedtime",
        apiField: "bedtime",
        id: "bedtime-input",
        label: "Bedtime (approx.)",
      },
      {
        kind: "select",
        key: "sleepQuality",
        apiField: "sleep_quality",
        id: "sleep-quality-select",
        label: "Sleep quality",
        options: SLEEP_QUALITY_OPTIONS,
        placeholderOption: "Select quality",
      },
      {
        kind: "checkbox",
        key: "wokeInNight",
        apiField: "woke_in_night",
        label: "Woke up in the night",
        alignEnd: true,
      },
      {
        kind: "number",
        key: "nightWakeups",
        apiField: "night_wakeups",
        id: "night-wakeups-input",
        label: "Approx. times woken",
        min: 1,
        max: 20,
        step: 1,
        showWhen: (draft) => draft.wokeInNight,
      },
    ],
  },
  {
    id: "movement_hydration",
    title: "Movement & hydration",
    fields: [
      {
        kind: "number",
        key: "waterLitres",
        apiField: "water_litres",
        id: "water-litres-input",
        label: "Water / fluids (litres)",
        min: 0,
        max: 10,
        step: 0.25,
      },
      {
        kind: "checkbox",
        key: "didExercise",
        label: "I exercised today",
        alignEnd: true,
      },
      {
        kind: "number",
        key: "aerobicMins",
        apiField: "exercise_aerobic_mins",
        id: "aerobic-mins-input",
        label: "Aerobic / cardio (mins)",
        min: 0,
        max: 600,
        step: 5,
        showWhen: (draft) => draft.didExercise,
      },
      {
        kind: "number",
        key: "anaerobicMins",
        apiField: "exercise_anaerobic_mins",
        id: "anaerobic-mins-input",
        label: "Anaerobic / strength & stretching (mins)",
        min: 0,
        max: 600,
        step: 5,
        showWhen: (draft) => draft.didExercise,
      },
      {
        kind: "select",
        key: "exerciseIntensity",
        apiField: "exercise_intensity",
        id: "exercise-intensity-select",
        label: "Exercise intensity",
        options: EXERCISE_INTENSITY_OPTIONS,
        placeholderOption: "Select intensity",
        showWhen: (draft) => draft.didExercise,
      },
    ],
  },
];

export const DEFAULT_CONTEXT_FIELDS: ReadonlyArray<DailyFieldConfig> = [
  {
    kind: "select",
    key: "dayType",
    apiField: "day_type",
    id: "day-type-select",
    label: "Day type",
    options: DAY_TYPE_OPTIONS,
    placeholderOption: "Select day type",
  },
  {
    kind: "select",
    key: "stressLevel",
    apiField: "stress_level",
    id: "stress-level-select",
    label: "Stress level",
    options: STRESS_LEVEL_OPTIONS,
    placeholderOption: "Select stress level",
  },
];

export type MigraineFlagKey = Extract<
  keyof EpisodeDraft,
  "withAura" | "nausea" | "vomiting"
>;

export const MIGRAINE_SYMPTOM_FLAGS: ReadonlyArray<{
  key: MigraineFlagKey;
  apiField: string;
  label: string;
}> = [
  { key: "withAura", apiField: "with_aura", label: "With aura" },
  { key: "nausea", apiField: "nausea", label: "Nausea" },
  { key: "vomiting", apiField: "vomiting", label: "Vomiting" },
];

const EXTRA_FIELD_LABELS: Record<string, string> = {
  episode_status: "Head status",
  pain_severity: "Pain severity",
  cycle_day: "Cycle day",
  intensity: "Headache intensity",
  medication_taken: "Medication taken",
  medications: "Medications",
  duration_hours: "Episode duration (hours)",
  duration_pre_meds_hours: "Duration before meds (hours)",
  duration_post_meds_hours: "Duration after meds (hours)",
  other_symptoms: "Other symptoms",
};

function buildApiFieldLabelLookup(): Record<string, string> {
  const labels: Record<string, string> = { ...EXTRA_FIELD_LABELS };
  const allConfiguredFields = [
    ...DEFAULT_DAILY_SECTIONS.flatMap((section) => section.fields),
    ...DEFAULT_CONTEXT_FIELDS,
  ];
  for (const field of allConfiguredFields) {
    if (field.apiField) {
      labels[field.apiField] = field.label;
    }
  }
  for (const flag of MIGRAINE_SYMPTOM_FLAGS) {
    labels[flag.apiField] = flag.label;
  }
  return labels;
}

const API_FIELD_LABELS = buildApiFieldLabelLookup();

export function getCheckInFieldLabel(apiFieldName: string): string {
  const knownLabel = API_FIELD_LABELS[apiFieldName];
  if (knownLabel !== undefined) {
    return knownLabel;
  }
  const spaced = apiFieldName.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
