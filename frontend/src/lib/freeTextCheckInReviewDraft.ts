import type {
  DayType,
  ExerciseIntensity,
  MedicationDraft,
  MigraineFlagKey,
  SleepQuality,
  StressLevel,
  SymptomDraft,
} from "@/components/checkin/checkinOptions";
import {
  buildCheckInPayload,
  createDraftId,
  createEmptyMeal,
  createEmptyMedication,
  createInitialDailyLogDraft,
  createInitialEpisodeDraft,
  parseOptionalNumber,
  type BuildPayloadResult,
  type DailyLogDraft,
  type EpisodeDraft,
  type FreeTextSubmissionContext,
} from "@/lib/checkinDraft";
import type { CheckInExtractionResponse } from "@/lib/checkinTypes";
import type { LoggedMeal, MealDraft, MealType } from "@/lib/meals";

export interface FreeTextCheckInReviewDraft {
  episode: EpisodeDraft;
  dailyLog: DailyLogDraft;
  freeTextContext: FreeTextSubmissionContext;
  hasEpisode: boolean;
  painSeverityInput: string;
  hasPainSeverity: boolean;
  hasHeadacheIntensity: boolean;
  extractedEpisodeFlags: ReadonlySet<MigraineFlagKey>;
  hasDurationHours: boolean;
  hasDurationPreMeds: boolean;
  hasDurationPostMeds: boolean;
  extractedDailyKeys: ReadonlySet<string>;
  hasCycleDay: boolean;
  hasMeals: boolean;
}

const VALID_SLEEP_QUALITIES: ReadonlySet<SleepQuality> = new Set([
  "none",
  "poor",
  "ok",
  "good",
]);
const VALID_EXERCISE_INTENSITIES: ReadonlySet<ExerciseIntensity> = new Set([
  "light",
  "moderate",
  "intense",
]);
const VALID_DAY_TYPES: ReadonlySet<DayType> = new Set(["work_day", "day_off"]);
const VALID_STRESS_LEVELS: ReadonlySet<StressLevel> = new Set([
  "low",
  "moderate",
  "high",
]);
const VALID_MEAL_TYPES: ReadonlySet<MealType> = new Set([
  "breakfast",
  "brunch",
  "lunch",
  "dinner",
  "snack",
]);

function isValidOption<TOption extends string>(
  value: unknown,
  allowedOptions: ReadonlySet<TOption>,
): value is TOption {
  return (
    typeof value === "string" && allowedOptions.has(value as TOption)
  );
}

function toResponsiveDraft(responsive: boolean | null): "yes" | "no" | "unsure" {
  if (responsive === true) {
    return "yes";
  }
  if (responsive === false) {
    return "no";
  }
  return "unsure";
}

function toExtractedMealDrafts(rawMeals: unknown): MealDraft[] {
  if (!Array.isArray(rawMeals)) {
    return [];
  }

  const drafts: MealDraft[] = [];
  for (const item of rawMeals) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const candidate = item as Record<string, unknown>;
    const mealType: MealType = isValidOption(candidate.type, VALID_MEAL_TYPES)
      ? candidate.type
      : "snack";
    const description =
      typeof candidate.description === "string"
        ? candidate.description
        : typeof candidate.food === "string"
          ? candidate.food
          : "";
    if (!description.trim()) {
      continue;
    }

    drafts.push({
      ...createEmptyMeal(),
      type: mealType,
      time: typeof candidate.time === "string" ? candidate.time : "",
      food: description.trim(),
    });
  }
  return drafts;
}

function mapExtractedEpisode(
  extracted: CheckInExtractionResponse,
): EpisodeDraft {
  const initialEpisode = createInitialEpisodeDraft();
  if (extracted.episode_status === null) {
    return initialEpisode;
  }

  const details = extracted.episode_details;
  const extractedMedications: MedicationDraft[] = (
    details.medications ?? []
  ).map((entry) => ({
    id: createDraftId("med"),
    category:
      extracted.episode_status === "headache" ? "painkiller" : entry.category,
    name: entry.name ?? "",
    dose: entry.dose ?? "",
    responsive: toResponsiveDraft(entry.responsive),
  }));

  const extractedSymptoms: SymptomDraft[] = Object.entries(
    details.other_symptoms ?? {},
  ).map(([symptomKey, symptomValue]) => ({
    id: createDraftId("sym"),
    key: symptomKey,
    value: symptomValue,
  }));

  const hasMedication =
    details.medication_taken === true || extractedMedications.length > 0;
  const defaultMedicationCategory =
    extracted.episode_status === "headache" ? "painkiller" : "triptan";

  return {
    ...initialEpisode,
    status: extracted.episode_status,
    headacheIntensity: details.intensity ?? initialEpisode.headacheIntensity,
    painSeverity: extracted.pain_severity ?? initialEpisode.painSeverity,
    withAura: details.with_aura === true,
    nausea: details.nausea === true,
    vomiting: details.vomiting === true,
    medicationTaken: hasMedication,
    medications:
      extractedMedications.length > 0
        ? extractedMedications
        : [createEmptyMedication(defaultMedicationCategory)],
    durationHours:
      details.duration_hours !== undefined ? String(details.duration_hours) : "",
    durationPreMedsHours:
      details.duration_pre_meds_hours !== undefined
        ? String(details.duration_pre_meds_hours)
        : "",
    durationPostMedsHours:
      details.duration_post_meds_hours !== undefined
        ? String(details.duration_post_meds_hours)
        : "",
    otherSymptoms: extractedSymptoms,
  };
}

function mapExtractedDailyLog(extracted: CheckInExtractionResponse): {
  dailyLog: DailyLogDraft;
  extractedDailyKeys: Set<string>;
} {
  const dailyLog = createInitialDailyLogDraft(null);
  const extractedDailyKeys = new Set<string>();
  const fields = extracted.custom_fields;

  if (extracted.sleep_hours !== null) {
    dailyLog.sleepHours = String(extracted.sleep_hours);
    extractedDailyKeys.add("sleepHours");
  }
  if (extracted.cycle_day !== null) {
    dailyLog.cycleDay = String(extracted.cycle_day);
  }
  if (typeof fields.bedtime === "string") {
    dailyLog.bedtime = fields.bedtime;
    extractedDailyKeys.add("bedtime");
  }
  if (isValidOption(fields.sleep_quality, VALID_SLEEP_QUALITIES)) {
    dailyLog.sleepQuality = fields.sleep_quality;
    extractedDailyKeys.add("sleepQuality");
  }
  if (typeof fields.woke_in_night === "boolean") {
    dailyLog.wokeInNight = fields.woke_in_night;
    extractedDailyKeys.add("wokeInNight");
  }
  if (typeof fields.night_wakeups === "number") {
    dailyLog.nightWakeups = String(fields.night_wakeups);
    extractedDailyKeys.add("nightWakeups");
  }
  if (typeof fields.water_litres === "number") {
    dailyLog.waterLitres = String(fields.water_litres);
    extractedDailyKeys.add("waterLitres");
  }
  if (typeof fields.exercise_aerobic_mins === "number") {
    dailyLog.aerobicMins = String(fields.exercise_aerobic_mins);
    dailyLog.didExercise = true;
    extractedDailyKeys.add("aerobicMins");
  }
  if (typeof fields.exercise_anaerobic_mins === "number") {
    dailyLog.anaerobicMins = String(fields.exercise_anaerobic_mins);
    dailyLog.didExercise = true;
    extractedDailyKeys.add("anaerobicMins");
  }
  if (isValidOption(fields.exercise_intensity, VALID_EXERCISE_INTENSITIES)) {
    dailyLog.exerciseIntensity = fields.exercise_intensity;
    dailyLog.didExercise = true;
    extractedDailyKeys.add("exerciseIntensity");
  }
  if (isValidOption(fields.day_type, VALID_DAY_TYPES)) {
    dailyLog.dayType = fields.day_type;
    extractedDailyKeys.add("dayType");
  }
  if (isValidOption(fields.stress_level, VALID_STRESS_LEVELS)) {
    dailyLog.stressLevel = fields.stress_level;
    extractedDailyKeys.add("stressLevel");
  }

  dailyLog.meals = toExtractedMealDrafts(fields.meals);

  return { dailyLog, extractedDailyKeys };
}

export function createFreeTextCheckInReviewDraft(
  extracted: CheckInExtractionResponse,
): FreeTextCheckInReviewDraft {
  const episode = mapExtractedEpisode(extracted);
  const { dailyLog, extractedDailyKeys } = mapExtractedDailyLog(extracted);

  const details = extracted.episode_details;
  const extractedEpisodeFlags = new Set<MigraineFlagKey>();
  if (details.with_aura !== undefined) {
    extractedEpisodeFlags.add("withAura");
  }
  if (details.nausea !== undefined) {
    extractedEpisodeFlags.add("nausea");
  }
  if (details.vomiting !== undefined) {
    extractedEpisodeFlags.add("vomiting");
  }

  return {
    episode,
    dailyLog,
    freeTextContext: {
      rawText: extracted.raw_text,
      untrackedFactors: extracted.untracked_factors,
    },
    hasEpisode: extracted.episode_status !== null,
    painSeverityInput:
      extracted.pain_severity !== null ? String(extracted.pain_severity) : "",
    hasPainSeverity: extracted.pain_severity !== null,
    hasHeadacheIntensity: details.intensity !== undefined,
    extractedEpisodeFlags,
    hasDurationHours: details.duration_hours !== undefined,
    hasDurationPreMeds: details.duration_pre_meds_hours !== undefined,
    hasDurationPostMeds: details.duration_post_meds_hours !== undefined,
    extractedDailyKeys,
    hasCycleDay: extracted.cycle_day !== null,
    hasMeals: dailyLog.meals.length > 0,
  };
}

export function buildFreeTextCheckInReviewPayload(
  review: FreeTextCheckInReviewDraft,
  todayMeals: LoggedMeal[],
  mealDraftsOverride?: MealDraft[],
): BuildPayloadResult {
  let painSeverity: number | null = null;
  if (review.episode.status === "migraine") {
    const parsedPain = parseOptionalNumber(review.painSeverityInput);
    if (
      parsedPain !== null &&
      (!Number.isInteger(parsedPain) || parsedPain < 1 || parsedPain > 10)
    ) {
      return {
        ok: false,
        error: "Pain severity must be a whole number between 1 and 10.",
      };
    }
    painSeverity = parsedPain;
  }

  const built = buildCheckInPayload(
    review.episode,
    review.dailyLog,
    todayMeals,
    mealDraftsOverride,
    review.freeTextContext,
  );
  if (!built.ok) {
    return built;
  }

  return {
    ok: true,
    payload: {
      ...built.payload,
      pain_severity: painSeverity,
    },
  };
}
