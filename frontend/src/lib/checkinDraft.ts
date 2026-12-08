import type { MigraineFlagKey } from "@/components/checkin/checkinConfig";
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
  CheckInExtractionResponse,
  EpisodeDetails,
  EpisodeStatus,
  HeadacheIntensity,
  MedicationCategory,
  MedicationEntry,
  UntrackedFactor,
} from "@/lib/checkins";
import {
  buildMergedMealsForSubmission,
  type LoggedMeal,
  type MealDraft,
  type MealType,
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

function parseOptionalNumber(rawValue: string): number | null {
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

const VALID_SLEEP_QUALITIES: ReadonlySet<string> = new Set([
  "none",
  "poor",
  "ok",
  "good",
]);
const VALID_EXERCISE_INTENSITIES: ReadonlySet<string> = new Set([
  "light",
  "moderate",
  "intense",
]);
const VALID_DAY_TYPES: ReadonlySet<string> = new Set(["work_day", "day_off"]);
const VALID_STRESS_LEVELS: ReadonlySet<string> = new Set([
  "low",
  "moderate",
  "high",
]);
const VALID_MEAL_TYPES: ReadonlySet<string> = new Set([
  "breakfast",
  "brunch",
  "lunch",
  "dinner",
  "snack",
]);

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
    const mealType =
      typeof candidate.type === "string" && VALID_MEAL_TYPES.has(candidate.type)
        ? (candidate.type as MealType)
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
  currentEpisode: EpisodeDraft,
): EpisodeDraft {
  if (extracted.episode_status === null) {
    return currentEpisode;
  }

  const details = extracted.episode_details;
  const extractedMeds: MedicationDraft[] = (details.medications ?? []).map(
    (entry) => ({
      id: createDraftId("med"),
      category:
        extracted.episode_status === "headache" ? "painkiller" : entry.category,
      name: entry.name ?? "",
      dose: entry.dose ?? "",
      responsive: toResponsiveDraft(entry.responsive),
    }),
  );

  const extractedSymptoms: SymptomDraft[] = Object.entries(
    details.other_symptoms ?? {},
  ).map(([symptomKey, symptomValue]) => ({
    id: createDraftId("sym"),
    key: symptomKey,
    value: symptomValue,
  }));

  const hasMedication =
    details.medication_taken === true || extractedMeds.length > 0;

  return {
    ...createInitialEpisodeDraft(),
    status: extracted.episode_status,
    headacheIntensity: details.intensity ?? currentEpisode.headacheIntensity,
    painSeverity: extracted.pain_severity ?? currentEpisode.painSeverity,
    withAura: details.with_aura === true,
    nausea: details.nausea === true,
    vomiting: details.vomiting === true,
    medicationTaken: hasMedication,
    medications:
      extractedMeds.length > 0
        ? extractedMeds
        : [
            createEmptyMedication(
              extracted.episode_status === "headache"
                ? "painkiller"
                : "triptan",
            ),
          ],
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

function mapExtractedDailyLog(
  extracted: CheckInExtractionResponse,
  currentDailyLog: DailyLogDraft,
): DailyLogDraft {
  const fields = extracted.custom_fields;
  const aerobicMins =
    typeof fields.exercise_aerobic_mins === "number"
      ? String(fields.exercise_aerobic_mins)
      : currentDailyLog.aerobicMins;
  const anaerobicMins =
    typeof fields.exercise_anaerobic_mins === "number"
      ? String(fields.exercise_anaerobic_mins)
      : currentDailyLog.anaerobicMins;
  const exerciseIntensity =
    typeof fields.exercise_intensity === "string" &&
    VALID_EXERCISE_INTENSITIES.has(fields.exercise_intensity)
      ? (fields.exercise_intensity as ExerciseIntensity)
      : currentDailyLog.exerciseIntensity;

  const hasExtractedExercise =
    typeof fields.exercise_aerobic_mins === "number" ||
    typeof fields.exercise_anaerobic_mins === "number" ||
    typeof fields.exercise_intensity === "string";

  const extractedMeals = toExtractedMealDrafts(fields.meals);

  return {
    ...currentDailyLog,
    sleepHours:
      extracted.sleep_hours !== null
        ? String(extracted.sleep_hours)
        : currentDailyLog.sleepHours,
    cycleDay:
      extracted.cycle_day !== null
        ? String(extracted.cycle_day)
        : currentDailyLog.cycleDay,
    bedtime:
      typeof fields.bedtime === "string"
        ? fields.bedtime
        : currentDailyLog.bedtime,
    sleepQuality:
      typeof fields.sleep_quality === "string" &&
      VALID_SLEEP_QUALITIES.has(fields.sleep_quality)
        ? (fields.sleep_quality as SleepQuality)
        : currentDailyLog.sleepQuality,
    wokeInNight:
      typeof fields.woke_in_night === "boolean"
        ? fields.woke_in_night
        : currentDailyLog.wokeInNight,
    nightWakeups:
      typeof fields.night_wakeups === "number"
        ? String(fields.night_wakeups)
        : currentDailyLog.nightWakeups,
    waterLitres:
      typeof fields.water_litres === "number"
        ? String(fields.water_litres)
        : currentDailyLog.waterLitres,
    didExercise: hasExtractedExercise ? true : currentDailyLog.didExercise,
    aerobicMins,
    anaerobicMins,
    exerciseIntensity,
    meals: extractedMeals.length > 0 ? extractedMeals : currentDailyLog.meals,
    dayType:
      typeof fields.day_type === "string" && VALID_DAY_TYPES.has(fields.day_type)
        ? (fields.day_type as DayType)
        : currentDailyLog.dayType,
    stressLevel:
      typeof fields.stress_level === "string" &&
      VALID_STRESS_LEVELS.has(fields.stress_level)
        ? (fields.stress_level as StressLevel)
        : currentDailyLog.stressLevel,
  };
}

export interface ExtractedReviewDraft {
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

export function createExtractionReviewDraft(
  extracted: CheckInExtractionResponse,
): ExtractedReviewDraft {
  const baseEpisode = createInitialEpisodeDraft();
  const baseDailyLog = createInitialDailyLogDraft(null);
  const episode = mapExtractedEpisode(extracted, baseEpisode);
  const dailyLog = mapExtractedDailyLog(extracted, baseDailyLog);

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

  const fields = extracted.custom_fields;
  const extractedDailyKeys = new Set<string>();
  if (extracted.sleep_hours !== null) {
    extractedDailyKeys.add("sleepHours");
  }
  if (typeof fields.bedtime === "string") {
    extractedDailyKeys.add("bedtime");
  }
  if (
    typeof fields.sleep_quality === "string" &&
    VALID_SLEEP_QUALITIES.has(fields.sleep_quality)
  ) {
    extractedDailyKeys.add("sleepQuality");
  }
  if (typeof fields.woke_in_night === "boolean") {
    extractedDailyKeys.add("wokeInNight");
  }
  if (typeof fields.night_wakeups === "number") {
    extractedDailyKeys.add("nightWakeups");
  }
  if (typeof fields.water_litres === "number") {
    extractedDailyKeys.add("waterLitres");
  }
  if (typeof fields.exercise_aerobic_mins === "number") {
    extractedDailyKeys.add("aerobicMins");
  }
  if (typeof fields.exercise_anaerobic_mins === "number") {
    extractedDailyKeys.add("anaerobicMins");
  }
  if (
    typeof fields.exercise_intensity === "string" &&
    VALID_EXERCISE_INTENSITIES.has(fields.exercise_intensity)
  ) {
    extractedDailyKeys.add("exerciseIntensity");
  }
  if (
    typeof fields.day_type === "string" &&
    VALID_DAY_TYPES.has(fields.day_type)
  ) {
    extractedDailyKeys.add("dayType");
  }
  if (
    typeof fields.stress_level === "string" &&
    VALID_STRESS_LEVELS.has(fields.stress_level)
  ) {
    extractedDailyKeys.add("stressLevel");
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

export function buildExtractionReviewPayload(
  review: ExtractedReviewDraft,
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

