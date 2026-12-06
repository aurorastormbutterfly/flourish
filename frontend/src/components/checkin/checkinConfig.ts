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
      id: string;
      label: string;
      showWhen?: (draft: DailyLogDraft) => boolean;
    }
  | {
      kind: "select";
      key: DailyStringFieldKey;
      id: string;
      label: string;
      options: ReadonlyArray<SelectOption<string>>;
      placeholderOption: string;
      showWhen?: (draft: DailyLogDraft) => boolean;
    }
  | {
      kind: "checkbox";
      key: DailyBooleanFieldKey;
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
        id: "sleep-hours-input",
        label: "Sleep (hours)",
        min: 0,
        max: 24,
        step: 0.25,
      },
      {
        kind: "time",
        key: "bedtime",
        id: "bedtime-input",
        label: "Bedtime (approx.)",
      },
      {
        kind: "select",
        key: "sleepQuality",
        id: "sleep-quality-select",
        label: "Sleep quality",
        options: SLEEP_QUALITY_OPTIONS,
        placeholderOption: "Select quality",
      },
      {
        kind: "checkbox",
        key: "wokeInNight",
        label: "Woke up in the night",
        alignEnd: true,
      },
      {
        kind: "number",
        key: "nightWakeups",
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
    id: "day-type-select",
    label: "Day type",
    options: DAY_TYPE_OPTIONS,
    placeholderOption: "Select day type",
  },
  {
    kind: "select",
    key: "stressLevel",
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
  label: string;
}> = [
  { key: "withAura", label: "With aura" },
  { key: "nausea", label: "Nausea" },
  { key: "vomiting", label: "Vomiting" },
];
