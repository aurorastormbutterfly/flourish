import type {
  DayType,
  ExerciseIntensity,
  MedicationDraft,
  SleepQuality,
  StressLevel,
  SymptomDraft,
} from "@/components/checkin/checkinOptions";
import type {
  CheckInCreatePayload,
  EpisodeDetails,
  EpisodeStatus,
  HeadacheIntensity,
  MedicationCategory,
  MedicationEntry,
  UntrackedFactor,
} from "@/lib/checkinTypes";
import {
  buildMergedMealsForSubmission,
  type LoggedMeal,
  type MealDraft,
} from "@/lib/meals";

export interface FreeTextSubmissionContext {
  rawText: string;
  untrackedFactors: UntrackedFactor[];
}

export interface EpisodeDraft {
  status: EpisodeStatus | null;
  headacheIntensity: HeadacheIntensity;
  painSeverity: number;
  withAura: boolean;
  nausea: boolean;
  vomiting: boolean;
  medicationTaken: boolean;
  medications: MedicationDraft[];
  durationHours: string;
  durationPreMedsHours: string;
  durationPostMedsHours: string;
  otherSymptoms: SymptomDraft[];
}

export interface DailyLogDraft {
  sleepHours: string;
  bedtime: string;
  sleepQuality: SleepQuality;
  wokeInNight: boolean;
  nightWakeups: string;
  waterLitres: string;
  didExercise: boolean;
  aerobicMins: string;
  anaerobicMins: string;
  exerciseIntensity: ExerciseIntensity;
  meals: MealDraft[];
  dayType: DayType;
  stressLevel: StressLevel;
  cycleDay: string;
}

const DEFAULT_PAIN_SEVERITY = 5;

export function createDraftId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createEmptyMedication(
  category: MedicationCategory = "painkiller",
): MedicationDraft {
  return {
    id: createDraftId("med"),
    category,
    name: "",
    dose: "",
    responsive: "unsure",
  };
}

export function createEmptySymptom(): SymptomDraft {
  return { id: createDraftId("sym"), key: "", value: "" };
}

export function createEmptyMeal(): MealDraft {
  return {
    id: createDraftId("meal"),
    type: "breakfast",
    time: "",
    food: "",
    updateExisting: false,
    targetMealIndex: 0,
    updateMode: "add",
  };
}

export function createInitialEpisodeDraft(): EpisodeDraft {
  return {
    status: null,
    headacheIntensity: "medium",
    painSeverity: DEFAULT_PAIN_SEVERITY,
    withAura: false,
    nausea: false,
    vomiting: false,
    medicationTaken: false,
    medications: [createEmptyMedication("painkiller")],
    durationHours: "",
    durationPreMedsHours: "",
    durationPostMedsHours: "",
    otherSymptoms: [],
  };
}

export function createInitialDailyLogDraft(
  suggestedCycleDay: number | null,
): DailyLogDraft {
  return {
    sleepHours: "",
    bedtime: "",
    sleepQuality: "",
    wokeInNight: false,
    nightWakeups: "",
    waterLitres: "",
    didExercise: false,
    aerobicMins: "",
    anaerobicMins: "",
    exerciseIntensity: "",
    meals: [],
    dayType: "",
    stressLevel: "",
    cycleDay: suggestedCycleDay !== null ? String(suggestedCycleDay) : "",
  };
}

export function parseOptionalNumber(rawValue: string): number | null {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function toMedicationEntries(
  drafts: MedicationDraft[],
  allowTriptan: boolean,
): MedicationEntry[] {
  return drafts
    .filter(
      (draft) =>
        draft.name.trim() || draft.dose.trim() || draft.responsive !== "unsure",
    )
    .map((draft) => ({
      category: allowTriptan ? draft.category : "painkiller",
      name: draft.name.trim() || null,
      dose: draft.dose.trim() || null,
      responsive:
        draft.responsive === "unsure" ? null : draft.responsive === "yes",
    }));
}

function toOtherSymptomsMap(drafts: SymptomDraft[]): Record<string, string> {
  const symptoms: Record<string, string> = {};
  for (const draft of drafts) {
    const trimmedKey = draft.key.trim();
    const trimmedValue = draft.value.trim();
    if (trimmedKey && trimmedValue) {
      symptoms[trimmedKey] = trimmedValue;
    }
  }
  return symptoms;
}

function buildEpisodeDetails(episode: EpisodeDraft): EpisodeDetails {
  if (episode.status === null || episode.status === "crystal_clear") {
    return {};
  }

  const parsedPre = parseOptionalNumber(episode.durationPreMedsHours);
  const parsedPost = parseOptionalNumber(episode.durationPostMedsHours);
  const parsedSingle = parseOptionalNumber(episode.durationHours);

  const durationFields: Partial<EpisodeDetails> = episode.medicationTaken
    ? {
        ...(parsedPre !== null ? { duration_pre_meds_hours: parsedPre } : {}),
        ...(parsedPost !== null
          ? { duration_post_meds_hours: parsedPost }
          : {}),
      }
    : {
        ...(parsedSingle !== null ? { duration_hours: parsedSingle } : {}),
      };

  const medicationEntries = episode.medicationTaken
    ? toMedicationEntries(episode.medications, episode.status === "migraine")
    : [];

  if (episode.status === "headache") {
    return {
      intensity: episode.headacheIntensity,
      medication_taken: episode.medicationTaken,
      medications: medicationEntries,
      ...durationFields,
    };
  }

  return {
    with_aura: episode.withAura,
    nausea: episode.nausea,
    vomiting: episode.vomiting,
    medication_taken: episode.medicationTaken,
    medications: medicationEntries,
    ...durationFields,
    other_symptoms: toOtherSymptomsMap(episode.otherSymptoms),
  };
}

function buildCustomFields(
  dailyLog: DailyLogDraft,
  todayMeals: LoggedMeal[],
  mealDrafts: MealDraft[],
) {
  const customFields: Record<string, unknown> = {};

  if (dailyLog.bedtime.trim()) {
    customFields.bedtime = dailyLog.bedtime.trim();
  }
  if (dailyLog.sleepQuality) {
    customFields.sleep_quality = dailyLog.sleepQuality;
  }
  if (dailyLog.wokeInNight) {
    customFields.woke_in_night = true;
    const parsedWakeups = parseOptionalNumber(dailyLog.nightWakeups);
    if (parsedWakeups !== null) {
      customFields.night_wakeups = parsedWakeups;
    }
  }

  const parsedWater = parseOptionalNumber(dailyLog.waterLitres);
  if (parsedWater !== null) {
    customFields.water_litres = parsedWater;
  }

  if (dailyLog.didExercise) {
    const parsedAerobic = parseOptionalNumber(dailyLog.aerobicMins);
    if (parsedAerobic !== null) {
      customFields.exercise_aerobic_mins = parsedAerobic;
    }
    const parsedAnaerobic = parseOptionalNumber(dailyLog.anaerobicMins);
    if (parsedAnaerobic !== null) {
      customFields.exercise_anaerobic_mins = parsedAnaerobic;
    }
    if (dailyLog.exerciseIntensity) {
      customFields.exercise_intensity = dailyLog.exerciseIntensity;
    }
  }

  const mergedMeals = buildMergedMealsForSubmission(todayMeals, mealDrafts);
  if (mergedMeals.meals.length > 0) {
    customFields.meals = mergedMeals.meals;
    customFields.meals_count = mergedMeals.meals.length;
  }

  if (dailyLog.dayType) {
    customFields.day_type = dailyLog.dayType;
  }
  if (dailyLog.stressLevel) {
    customFields.stress_level = dailyLog.stressLevel;
  }

  return { customFields, mealsMode: mergedMeals.mealsMode };
}

export type BuildPayloadResult =
  | { ok: true; payload: CheckInCreatePayload }
  | { ok: false; error: string };

export function buildCheckInPayload(
  episode: EpisodeDraft,
  dailyLog: DailyLogDraft,
  todayMeals: LoggedMeal[],
  mealDraftsOverride?: MealDraft[],
  freeTextContext?: FreeTextSubmissionContext | null,
): BuildPayloadResult {
  const parsedCycleDay = parseOptionalNumber(dailyLog.cycleDay);
  if (
    parsedCycleDay !== null &&
    (!Number.isInteger(parsedCycleDay) ||
      parsedCycleDay < 1 ||
      parsedCycleDay > 40)
  ) {
    return {
      ok: false,
      error: "Cycle day must be a whole number between 1 and 40.",
    };
  }

  const parsedSleep = parseOptionalNumber(dailyLog.sleepHours);
  const { customFields, mealsMode } = buildCustomFields(
    dailyLog,
    todayMeals,
    mealDraftsOverride ?? dailyLog.meals,
  );

  const trimmedNote = freeTextContext?.rawText.trim() ?? "";
  const hasFreeText = trimmedNote.length > 0;
  if (
    hasFreeText &&
    freeTextContext &&
    freeTextContext.untrackedFactors.length > 0
  ) {
    // Store clinically notable untracked factors silently for future pattern analysis.
    customFields.untracked_factors = freeTextContext.untrackedFactors;
  }

  const hasAnyData =
    episode.status !== null ||
    parsedSleep !== null ||
    parsedCycleDay !== null ||
    Object.keys(customFields).length > 0 ||
    hasFreeText;

  if (!hasAnyData) {
    return {
      ok: false,
      error: "Enter at least one detail before saving your check-in.",
    };
  }

  return {
    ok: true,
    payload: {
      episode_status: episode.status,
      pain_severity: episode.status === "migraine" ? episode.painSeverity : null,
      sleep_hours: parsedSleep,
      cycle_day: parsedCycleDay,
      episode_details: buildEpisodeDetails(episode),
      custom_fields: customFields,
      ...(hasFreeText ? { raw_text: trimmedNote, source: "free_text" } : {}),
      on_conflict: "ask",
      meals_mode: mealsMode,
    },
  };
}

