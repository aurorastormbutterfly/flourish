"use client";

import { useEffect, useState, type FormEvent } from "react";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ApiError } from "@/lib/api";
import {
  CheckInConflictError,
  formatConflictValue,
  type CheckInCreatePayload,
  type EpisodeDetails,
  type EpisodeStatus,
  type FieldConflict,
  type HeadacheIntensity,
  type MealsMergeMode,
  type MedicationCategory,
  type MedicationEntry,
} from "@/lib/checkins";
import {
  buildMergedMealsForSubmission,
  findDuplicateMealTypeMatch,
  formatMealOptionLabel,
  formatMealTypeLabel,
  type DuplicateMealMatch,
  type LoggedMeal,
  type MealDraft,
  type MealType,
  type MealUpdateMode,
} from "@/lib/meals";
import styles from "./CheckInForm.module.scss";

type SleepQuality = "" | "none" | "poor" | "ok" | "good";
type ExerciseIntensity = "" | "light" | "moderate" | "intense";
type DayType = "" | "work_day" | "day_off";
type StressLevel = "" | "low" | "moderate" | "high";

interface MedicationDraft {
  id: string;
  category: MedicationCategory;
  name: string;
  dose: string;
  responsive: "unsure" | "yes" | "no";
}

interface SymptomDraft {
  id: string;
  key: string;
  value: string;
}

interface CheckInFormProps {
  suggestedCycleDay: number | null;
  todayMeals?: LoggedMeal[];
  onSubmitCheckIn: (payload: CheckInCreatePayload) => Promise<void>;
}

const DEFAULT_PAIN_SEVERITY = 5;

const HEAD_STATUS_OPTIONS: Array<{ value: EpisodeStatus; label: string }> = [
  { value: "crystal_clear", label: "Crystal clear" },
  { value: "headache", label: "Headache" },
  { value: "migraine", label: "Migraine" },
];

function createDraftId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function createEmptyMedication(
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

function createEmptySymptom(): SymptomDraft {
  return {
    id: createDraftId("sym"),
    key: "",
    value: "",
  };
}

function createEmptyMeal(): MealDraft {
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

export function CheckInForm({
  suggestedCycleDay,
  todayMeals = [],
  onSubmitCheckIn,
}: CheckInFormProps) {
  const [episodeStatus, setEpisodeStatus] = useState<EpisodeStatus | null>(
    null,
  );
  const [headacheIntensity, setHeadacheIntensity] =
    useState<HeadacheIntensity>("medium");
  const [painSeverity, setPainSeverity] = useState<number>(
    DEFAULT_PAIN_SEVERITY,
  );
  const [withAura, setWithAura] = useState(false);
  const [nausea, setNausea] = useState(false);
  const [vomiting, setVomiting] = useState(false);

  const [medicationTaken, setMedicationTaken] = useState(false);
  const [medications, setMedications] = useState<MedicationDraft[]>([
    createEmptyMedication("painkiller"),
  ]);
  const [durationHours, setDurationHours] = useState("");
  const [durationPreMedsHours, setDurationPreMedsHours] = useState("");
  const [durationPostMedsHours, setDurationPostMedsHours] = useState("");
  const [otherSymptoms, setOtherSymptoms] = useState<SymptomDraft[]>([]);

  const [sleepHours, setSleepHours] = useState("");
  const [bedtime, setBedtime] = useState("");
  const [sleepQuality, setSleepQuality] = useState<SleepQuality>("");
  const [wokeInNight, setWokeInNight] = useState(false);
  const [nightWakeups, setNightWakeups] = useState("");

  const [waterLitres, setWaterLitres] = useState("");
  const [didExercise, setDidExercise] = useState(false);
  const [aerobicMins, setAerobicMins] = useState("");
  const [anaerobicMins, setAnaerobicMins] = useState("");
  const [exerciseIntensity, setExerciseIntensity] =
    useState<ExerciseIntensity>("");

  const [meals, setMeals] = useState<MealDraft[]>([]);

  const [dayType, setDayType] = useState<DayType>("");
  const [stressLevel, setStressLevel] = useState<StressLevel>("");
  const [cycleDay, setCycleDay] = useState(
    suggestedCycleDay !== null ? String(suggestedCycleDay) : "",
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [pendingConflicts, setPendingConflicts] = useState<FieldConflict[]>([]);
  const [pendingPayload, setPendingPayload] =
    useState<CheckInCreatePayload | null>(null);
  const [pendingMealMatch, setPendingMealMatch] =
    useState<DuplicateMealMatch | null>(null);

  useEffect(() => {
    if (suggestedCycleDay !== null) {
      setCycleDay((currentValue) =>
        currentValue === "" ? String(suggestedCycleDay) : currentValue,
      );
    }
  }, [suggestedCycleDay]);

  function handleToggleStatus(targetStatus: EpisodeStatus) {
    setEpisodeStatus((currentStatus) => {
      const nextStatus = currentStatus === targetStatus ? null : targetStatus;
      if (nextStatus === "headache") {
        setMedications((currentList) =>
          currentList.map((entry) => ({ ...entry, category: "painkiller" })),
        );
      }
      return nextStatus;
    });
  }

  function updateMedication(
    medicationId: string,
    patch: Partial<MedicationDraft>,
  ) {
    setMedications((currentList) =>
      currentList.map((entry) =>
        entry.id === medicationId ? { ...entry, ...patch } : entry,
      ),
    );
  }

  function updateSymptom(symptomId: string, patch: Partial<SymptomDraft>) {
    setOtherSymptoms((currentList) =>
      currentList.map((entry) =>
        entry.id === symptomId ? { ...entry, ...patch } : entry,
      ),
    );
  }

  function updateMeal(mealId: string, patch: Partial<MealDraft>) {
    setMeals((currentList) =>
      currentList.map((entry) =>
        entry.id === mealId ? { ...entry, ...patch } : entry,
      ),
    );
  }

  function buildEpisodeDetails(): EpisodeDetails {
    if (episodeStatus === null || episodeStatus === "crystal_clear") {
      return {};
    }

    const parsedPre = parseOptionalNumber(durationPreMedsHours);
    const parsedPost = parseOptionalNumber(durationPostMedsHours);
    const parsedSingle = parseOptionalNumber(durationHours);

    const durationFields: Partial<EpisodeDetails> = medicationTaken
      ? {
          ...(parsedPre !== null ? { duration_pre_meds_hours: parsedPre } : {}),
          ...(parsedPost !== null
            ? { duration_post_meds_hours: parsedPost }
            : {}),
        }
      : {
          ...(parsedSingle !== null ? { duration_hours: parsedSingle } : {}),
        };

    const medicationEntries = medicationTaken
      ? toMedicationEntries(medications, episodeStatus === "migraine")
      : [];

    if (episodeStatus === "headache") {
      return {
        intensity: headacheIntensity,
        medication_taken: medicationTaken,
        medications: medicationEntries,
        ...durationFields,
      };
    }

    return {
      with_aura: withAura,
      nausea,
      vomiting,
      medication_taken: medicationTaken,
      medications: medicationEntries,
      ...durationFields,
      other_symptoms: toOtherSymptomsMap(otherSymptoms),
    };
  }

  function buildCustomFields(mealDrafts: MealDraft[]): {
    customFields: Record<string, unknown>;
    resolvedMealsMode: MealsMergeMode;
  } {
    const customFields: Record<string, unknown> = {};

    if (bedtime.trim()) {
      customFields.bedtime = bedtime.trim();
    }
    if (sleepQuality) {
      customFields.sleep_quality = sleepQuality;
    }
    if (wokeInNight) {
      customFields.woke_in_night = true;
      const parsedWakeups = parseOptionalNumber(nightWakeups);
      if (parsedWakeups !== null) {
        customFields.night_wakeups = parsedWakeups;
      }
    }

    const parsedWater = parseOptionalNumber(waterLitres);
    if (parsedWater !== null) {
      customFields.water_litres = parsedWater;
    }

    if (didExercise) {
      const parsedAerobic = parseOptionalNumber(aerobicMins);
      if (parsedAerobic !== null) {
        customFields.exercise_aerobic_mins = parsedAerobic;
      }
      const parsedAnaerobic = parseOptionalNumber(anaerobicMins);
      if (parsedAnaerobic !== null) {
        customFields.exercise_anaerobic_mins = parsedAnaerobic;
      }
      if (exerciseIntensity) {
        customFields.exercise_intensity = exerciseIntensity;
      }
    }

    const mergedMeals = buildMergedMealsForSubmission(todayMeals, mealDrafts);
    if (mergedMeals.meals.length > 0) {
      customFields.meals = mergedMeals.meals;
      customFields.meals_count = mergedMeals.meals.length;
    }

    if (dayType) {
      customFields.day_type = dayType;
    }
    if (stressLevel) {
      customFields.stress_level = stressLevel;
    }

    return {
      customFields,
      resolvedMealsMode: mergedMeals.mealsMode,
    };
  }

  function resetFormFields() {
    setEpisodeStatus(null);
    setHeadacheIntensity("medium");
    setPainSeverity(DEFAULT_PAIN_SEVERITY);
    setWithAura(false);
    setNausea(false);
    setVomiting(false);
    setMedicationTaken(false);
    setMedications([createEmptyMedication("painkiller")]);
    setDurationHours("");
    setDurationPreMedsHours("");
    setDurationPostMedsHours("");
    setOtherSymptoms([]);
    setSleepHours("");
    setBedtime("");
    setSleepQuality("");
    setWokeInNight(false);
    setNightWakeups("");
    setWaterLitres("");
    setDidExercise(false);
    setAerobicMins("");
    setAnaerobicMins("");
    setExerciseIntensity("");
    setMeals([]);
    setDayType("");
    setStressLevel("");
  }

  async function submitPayload(payload: CheckInCreatePayload) {
    setIsSubmitting(true);
    try {
      await onSubmitCheckIn(payload);
      setPendingConflicts([]);
      setPendingPayload(null);
      setPendingMealMatch(null);
      resetFormFields();
      setSuccessMessage("Check-in saved.");
    } catch (error) {
      if (error instanceof CheckInConflictError) {
        setPendingConflicts(error.conflicts);
        setPendingPayload(payload);
      } else if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Unable to save your check-in. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function buildPayload(mealDrafts: MealDraft[]): CheckInCreatePayload | null {
    const parsedCycleDay = parseOptionalNumber(cycleDay);
    if (
      parsedCycleDay !== null &&
      (!Number.isInteger(parsedCycleDay) ||
        parsedCycleDay < 1 ||
        parsedCycleDay > 40)
    ) {
      setErrorMessage("Cycle day must be a whole number between 1 and 40.");
      return null;
    }

    const parsedSleep = parseOptionalNumber(sleepHours);
    const { customFields, resolvedMealsMode } = buildCustomFields(mealDrafts);

    const hasAnyData =
      episodeStatus !== null ||
      parsedSleep !== null ||
      parsedCycleDay !== null ||
      Object.keys(customFields).length > 0;

    if (!hasAnyData) {
      setErrorMessage("Enter at least one detail before saving your check-in.");
      return null;
    }

    return {
      episode_status: episodeStatus,
      pain_severity: episodeStatus === "migraine" ? painSeverity : null,
      sleep_hours: parsedSleep,
      cycle_day: parsedCycleDay,
      episode_details: buildEpisodeDetails(),
      custom_fields: customFields,
      on_conflict: "ask",
      meals_mode: resolvedMealsMode,
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setPendingConflicts([]);
    setPendingPayload(null);
    setPendingMealMatch(null);

    const duplicateMatch = findDuplicateMealTypeMatch(todayMeals, meals);
    if (duplicateMatch !== null) {
      setPendingMealMatch(duplicateMatch);
      return;
    }

    const payload = buildPayload(meals);
    if (payload !== null) {
      await submitPayload(payload);
    }
  }

  async function handleResolveDuplicateMeal(
    resolution: "add_to_existing" | "keep_separate",
  ) {
    if (pendingMealMatch === null) {
      return;
    }

    const resolvedDrafts: MealDraft[] =
      resolution === "add_to_existing"
        ? meals.map((draft) =>
            draft.id === pendingMealMatch.draftId
              ? {
                  ...draft,
                  updateExisting: true,
                  targetMealIndex: pendingMealMatch.existingIndex,
                  updateMode: "add",
                }
              : draft,
          )
        : meals;

    setPendingMealMatch(null);
    const payload = buildPayload(resolvedDrafts);
    if (payload !== null) {
      await submitPayload(payload);
    }
  }

  async function handleConfirmReplace() {
    if (pendingPayload === null) {
      return;
    }
    setErrorMessage(null);
    await submitPayload({ ...pendingPayload, on_conflict: "replace" });
  }

  function handleCancelReplace() {
    setPendingConflicts([]);
    setPendingPayload(null);
  }

  const isMigraine = episodeStatus === "migraine";
  const isHeadache = episodeStatus === "headache";

  return (
    <section className={styles.card} aria-labelledby="checkin-form-heading">
      <h2 id="checkin-form-heading" className={styles.heading}>
        Log a check-in
      </h2>

      {errorMessage !== null && (
        <div
          className={`${styles.statusAlert} ${styles.statusError}`}
          role="alert"
        >
          {errorMessage}
        </div>
      )}

      {successMessage !== null && (
        <div
          className={`${styles.statusAlert} ${styles.statusSuccess}`}
          role="status"
        >
          {successMessage}
        </div>
      )}

      {pendingMealMatch !== null && (
        <ConfirmDialog
          title={`You already logged ${formatMealTypeLabel(pendingMealMatch.existingMeal.type)} today`}
          onCancel={() => setPendingMealMatch(null)}
          actions={
            <>
              <button
                type="button"
                className={styles.submitButton}
                disabled={isSubmitting}
                onClick={() => void handleResolveDuplicateMeal("add_to_existing")}
              >
                Add to existing{" "}
                {formatMealTypeLabel(pendingMealMatch.existingMeal.type)}
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                disabled={isSubmitting}
                onClick={() => void handleResolveDuplicateMeal("keep_separate")}
              >
                Log as separate meal
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                disabled={isSubmitting}
                onClick={() => setPendingMealMatch(null)}
              >
                Cancel
              </button>
            </>
          }
        >
          <p>
            Today&apos;s{" "}
            {formatMealTypeLabel(pendingMealMatch.existingMeal.type)} currently
            has: <strong>{pendingMealMatch.existingMeal.food}</strong>.
          </p>
          <p>
            Would you like to add{" "}
            <strong>{pendingMealMatch.incomingFood}</strong> to that meal, or
            record it as a separate entry?
          </p>
        </ConfirmDialog>
      )}

      {pendingConflicts.length > 0 && (
        <ConfirmDialog
          title="Replace existing values for today?"
          onCancel={handleCancelReplace}
          actions={
            <>
              <button
                type="button"
                className={styles.submitButton}
                disabled={isSubmitting}
                onClick={() => void handleConfirmReplace()}
              >
                Replace existing values
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                disabled={isSubmitting}
                onClick={handleCancelReplace}
              >
                Cancel
              </button>
            </>
          }
        >
          <p>Today already has values for these fields:</p>
          <ul className={styles.conflictList}>
            {pendingConflicts.map((conflict) => (
              <li key={conflict.field}>
                <strong>{conflict.label}:</strong> currently{" "}
                {formatConflictValue(conflict.existing_value)}, new value{" "}
                {formatConflictValue(conflict.incoming_value)}
              </li>
            ))}
          </ul>
        </ConfirmDialog>
      )}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>How is your head today?</legend>
          <div className={styles.choiceGrid}>
            {HEAD_STATUS_OPTIONS.map((option) => {
              const isSelected = episodeStatus === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isSelected}
                  className={`${styles.choiceButton} ${isSelected ? styles.choiceButtonActive : ""}`}
                  onClick={() => handleToggleStatus(option.value)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        {(isHeadache || isMigraine) && (
          <div className={styles.panel}>
            {isHeadache && (
              <fieldset className={styles.fieldset}>
                <legend className={styles.legend}>Headache intensity</legend>
                <div className={styles.choiceGrid}>
                  {(["light", "medium", "severe"] as HeadacheIntensity[]).map(
                    (level) => (
                      <label key={level} className={styles.choiceLabel}>
                        <input
                          type="radio"
                          name="headacheIntensity"
                          value={level}
                          checked={headacheIntensity === level}
                          onChange={() => setHeadacheIntensity(level)}
                          className={styles.hiddenRadio}
                        />
                        <span>
                          {level.charAt(0).toUpperCase() + level.slice(1)}
                        </span>
                      </label>
                    ),
                  )}
                </div>
              </fieldset>
            )}

            {isMigraine && (
              <>
                <div className={styles.field}>
                  <label htmlFor="pain-severity-input" className={styles.label}>
                    Pain severity (1 to 10)
                  </label>
                  <div className={styles.rangeRow}>
                    <input
                      id="pain-severity-input"
                      type="range"
                      min={1}
                      max={10}
                      step={1}
                      value={painSeverity}
                      onChange={(event) =>
                        setPainSeverity(Number(event.target.value))
                      }
                      className={styles.rangeInput}
                    />
                    <output
                      htmlFor="pain-severity-input"
                      className={styles.severityReadout}
                    >
                      {painSeverity} / 10
                    </output>
                  </div>
                </div>

                <fieldset className={styles.fieldset}>
                  <legend className={styles.legend}>Migraine symptoms</legend>
                  <div className={styles.checkboxGroup}>
                    <label className={styles.checkboxLabel}>
                      <input
                        type="checkbox"
                        checked={withAura}
                        onChange={(event) => setWithAura(event.target.checked)}
                      />
                      <span>With aura</span>
                    </label>
                    <label className={styles.checkboxLabel}>
                      <input
                        type="checkbox"
                        checked={nausea}
                        onChange={(event) => setNausea(event.target.checked)}
                      />
                      <span>Nausea</span>
                    </label>
                    <label className={styles.checkboxLabel}>
                      <input
                        type="checkbox"
                        checked={vomiting}
                        onChange={(event) => setVomiting(event.target.checked)}
                      />
                      <span>Vomiting</span>
                    </label>
                  </div>
                </fieldset>
              </>
            )}

            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={medicationTaken}
                onChange={(event) => setMedicationTaken(event.target.checked)}
              />
              <span>Medication taken</span>
            </label>

            {medicationTaken ? (
              <>
                <div className={styles.fieldGrid}>
                  <div className={styles.field}>
                    <label
                      htmlFor="duration-pre-meds-input"
                      className={styles.label}
                    >
                      Duration before meds (hours)
                    </label>
                    <input
                      id="duration-pre-meds-input"
                      type="number"
                      min={0}
                      max={168}
                      step={0.25}
                      className={styles.input}
                      value={durationPreMedsHours}
                      onChange={(event) =>
                        setDurationPreMedsHours(event.target.value)
                      }
                    />
                  </div>
                  <div className={styles.field}>
                    <label
                      htmlFor="duration-post-meds-input"
                      className={styles.label}
                    >
                      Duration after meds (hours)
                    </label>
                    <input
                      id="duration-post-meds-input"
                      type="number"
                      min={0}
                      max={168}
                      step={0.25}
                      className={styles.input}
                      value={durationPostMedsHours}
                      onChange={(event) =>
                        setDurationPostMedsHours(event.target.value)
                      }
                    />
                  </div>
                </div>

                <datalist id="common-painkillers">
                  <option value="Paracetamol" />
                  <option value="Ibuprofen" />
                  <option value="Aspirin" />
                  <option value="Codeine" />
                </datalist>

                <div className={styles.subList}>
                  {medications.map((medication, index) => (
                    <div key={medication.id} className={styles.subCard}>
                      <div className={styles.field}>
                        <label
                          htmlFor={`med-type-${medication.id}`}
                          className={styles.label}
                        >
                          Medication type
                        </label>
                        <select
                          id={`med-type-${medication.id}`}
                          className={styles.select}
                          value={medication.category}
                          onChange={(event) =>
                            updateMedication(medication.id, {
                              category: event.target
                                .value as MedicationCategory,
                            })
                          }
                        >
                          <option value="painkiller">Painkiller</option>
                          {isMigraine && (
                            <option value="triptan">Triptan</option>
                          )}
                        </select>
                      </div>

                      <div className={styles.field}>
                        <label
                          htmlFor={`med-name-${medication.id}`}
                          className={styles.label}
                        >
                          Medication name
                        </label>
                        <input
                          id={`med-name-${medication.id}`}
                          type="text"
                          list="common-painkillers"
                          placeholder={
                            medication.category === "triptan"
                              ? "e.g. Sumatriptan"
                              : "e.g. Ibuprofen"
                          }
                          className={styles.input}
                          value={medication.name}
                          onChange={(event) =>
                            updateMedication(medication.id, {
                              name: event.target.value,
                            })
                          }
                        />
                      </div>

                      <div className={styles.field}>
                        <label
                          htmlFor={`med-dose-${medication.id}`}
                          className={styles.label}
                        >
                          Dose
                        </label>
                        <input
                          id={`med-dose-${medication.id}`}
                          type="text"
                          placeholder="e.g. 400mg"
                          className={styles.input}
                          value={medication.dose}
                          onChange={(event) =>
                            updateMedication(medication.id, {
                              dose: event.target.value,
                            })
                          }
                        />
                      </div>

                      <div className={styles.field}>
                        <label
                          htmlFor={`med-responsive-${medication.id}`}
                          className={styles.label}
                        >
                          Responsive
                        </label>
                        <select
                          id={`med-responsive-${medication.id}`}
                          className={styles.select}
                          value={medication.responsive}
                          onChange={(event) =>
                            updateMedication(medication.id, {
                              responsive: event.target.value as
                                | "unsure"
                                | "yes"
                                | "no",
                            })
                          }
                        >
                          <option value="unsure">Not sure</option>
                          <option value="yes">Yes</option>
                          <option value="no">No</option>
                        </select>
                      </div>

                      {index > 0 && (
                        <button
                          type="button"
                          className={styles.removeButton}
                          onClick={() =>
                            setMedications((currentList) =>
                              currentList.filter(
                                (item) => item.id !== medication.id,
                              ),
                            )
                          }
                        >
                          Remove medication
                        </button>
                      )}
                    </div>
                  ))}

                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() =>
                      setMedications((currentList) => [
                        ...currentList,
                        createEmptyMedication("painkiller"),
                      ])
                    }
                  >
                    + Add another medication
                  </button>
                </div>
              </>
            ) : (
              <div className={styles.field}>
                <label htmlFor="duration-single-input" className={styles.label}>
                  Duration (hours)
                </label>
                <input
                  id="duration-single-input"
                  type="number"
                  min={0}
                  max={168}
                  step={0.25}
                  className={styles.input}
                  value={durationHours}
                  onChange={(event) => setDurationHours(event.target.value)}
                />
              </div>
            )}

            {isMigraine && (
              <div className={styles.subList}>
                {otherSymptoms.map((symptom) => (
                  <div key={symptom.id} className={styles.subCard}>
                    <div className={styles.field}>
                      <label
                        htmlFor={`symptom-key-${symptom.id}`}
                        className={styles.label}
                      >
                        Symptom name
                      </label>
                      <input
                        id={`symptom-key-${symptom.id}`}
                        type="text"
                        placeholder="e.g. Light sensitivity"
                        className={styles.input}
                        value={symptom.key}
                        onChange={(event) =>
                          updateSymptom(symptom.id, { key: event.target.value })
                        }
                      />
                    </div>
                    <div className={styles.field}>
                      <label
                        htmlFor={`symptom-value-${symptom.id}`}
                        className={styles.label}
                      >
                        Symptom detail
                      </label>
                      <input
                        id={`symptom-value-${symptom.id}`}
                        type="text"
                        placeholder="e.g. High"
                        className={styles.input}
                        value={symptom.value}
                        onChange={(event) =>
                          updateSymptom(symptom.id, {
                            value: event.target.value,
                          })
                        }
                      />
                    </div>
                    <button
                      type="button"
                      className={styles.removeButton}
                      onClick={() =>
                        setOtherSymptoms((currentList) =>
                          currentList.filter((item) => item.id !== symptom.id),
                        )
                      }
                    >
                      Remove symptom
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() =>
                    setOtherSymptoms((currentList) => [
                      ...currentList,
                      createEmptySymptom(),
                    ])
                  }
                >
                  + Add symptom
                </button>
              </div>
            )}
          </div>
        )}

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Daily log</legend>

          <div className={styles.dailyGroup}>
            <span className={styles.groupTitle}>Sleep</span>
            <div className={styles.fieldGrid}>
              <div className={styles.field}>
                <label htmlFor="sleep-hours-input" className={styles.label}>
                  Sleep (hours)
                </label>
                <input
                  id="sleep-hours-input"
                  type="number"
                  min={0}
                  max={24}
                  step={0.25}
                  className={styles.input}
                  value={sleepHours}
                  onChange={(event) => setSleepHours(event.target.value)}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="bedtime-input" className={styles.label}>
                  Bedtime (approx.)
                </label>
                <input
                  id="bedtime-input"
                  type="time"
                  className={styles.input}
                  value={bedtime}
                  onChange={(event) => setBedtime(event.target.value)}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="sleep-quality-select" className={styles.label}>
                  Sleep quality
                </label>
                <select
                  id="sleep-quality-select"
                  className={styles.select}
                  value={sleepQuality}
                  onChange={(event) =>
                    setSleepQuality(event.target.value as SleepQuality)
                  }
                >
                  <option value="">Select quality</option>
                  <option value="none">None</option>
                  <option value="poor">Poor</option>
                  <option value="ok">OK</option>
                  <option value="good">Good</option>
                </select>
              </div>

              <div className={`${styles.field} ${styles.checkboxField}`}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={wokeInNight}
                    onChange={(event) => setWokeInNight(event.target.checked)}
                  />
                  <span>Woke up in the night</span>
                </label>
              </div>

              {wokeInNight && (
                <div className={styles.field}>
                  <label htmlFor="night-wakeups-input" className={styles.label}>
                    Approx. times woken
                  </label>
                  <input
                    id="night-wakeups-input"
                    type="number"
                    min={1}
                    max={20}
                    step={1}
                    className={styles.input}
                    value={nightWakeups}
                    onChange={(event) => setNightWakeups(event.target.value)}
                  />
                </div>
              )}
            </div>
          </div>

          <div className={styles.dailyGroup}>
            <span className={styles.groupTitle}>Movement &amp; hydration</span>
            <div className={styles.fieldGrid}>
              <div className={styles.field}>
                <label htmlFor="water-litres-input" className={styles.label}>
                  Water / fluids (litres)
                </label>
                <input
                  id="water-litres-input"
                  type="number"
                  min={0}
                  max={10}
                  step={0.25}
                  className={styles.input}
                  value={waterLitres}
                  onChange={(event) => setWaterLitres(event.target.value)}
                />
              </div>

              <div className={`${styles.field} ${styles.checkboxField}`}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={didExercise}
                    onChange={(event) => setDidExercise(event.target.checked)}
                  />
                  <span>I exercised today</span>
                </label>
              </div>

              {didExercise && (
                <>
                  <div className={styles.field}>
                    <label
                      htmlFor="aerobic-mins-input"
                      className={styles.label}
                    >
                      Aerobic / cardio (mins)
                    </label>
                    <input
                      id="aerobic-mins-input"
                      type="number"
                      min={0}
                      max={600}
                      step={5}
                      className={styles.input}
                      value={aerobicMins}
                      onChange={(event) => setAerobicMins(event.target.value)}
                    />
                  </div>

                  <div className={styles.field}>
                    <label
                      htmlFor="anaerobic-mins-input"
                      className={styles.label}
                    >
                      Anaerobic / strength &amp; stretching (mins)
                    </label>
                    <input
                      id="anaerobic-mins-input"
                      type="number"
                      min={0}
                      max={600}
                      step={5}
                      className={styles.input}
                      value={anaerobicMins}
                      onChange={(event) => setAnaerobicMins(event.target.value)}
                    />
                  </div>

                  <div className={styles.field}>
                    <label
                      htmlFor="exercise-intensity-select"
                      className={styles.label}
                    >
                      Exercise intensity
                    </label>
                    <select
                      id="exercise-intensity-select"
                      className={styles.select}
                      value={exerciseIntensity}
                      onChange={(event) =>
                        setExerciseIntensity(
                          event.target.value as ExerciseIntensity,
                        )
                      }
                    >
                      <option value="">Select intensity</option>
                      <option value="light">Light</option>
                      <option value="moderate">Moderate</option>
                      <option value="intense">Intense</option>
                    </select>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className={styles.dailyGroup}>
            <span className={styles.groupTitle}>Meals</span>
            <div className={styles.subList}>
              {meals.map((meal) => (
                <div key={meal.id} className={styles.subCard}>
                  {todayMeals.length > 0 && (
                    <div className={`${styles.field} ${styles.fullWidth}`}>
                      <label className={styles.checkboxLabel}>
                        <input
                          type="checkbox"
                          checked={meal.updateExisting}
                          onChange={(event) =>
                            updateMeal(meal.id, {
                              updateExisting: event.target.checked,
                            })
                          }
                        />
                        <span>Update existing meal</span>
                      </label>
                    </div>
                  )}

                  {meal.updateExisting && todayMeals.length > 0 ? (
                    <>
                      <div className={styles.field}>
                        <label
                          htmlFor={`meal-target-${meal.id}`}
                          className={styles.label}
                        >
                          Which meal
                        </label>
                        <select
                          id={`meal-target-${meal.id}`}
                          className={styles.select}
                          value={meal.targetMealIndex}
                          onChange={(event) =>
                            updateMeal(meal.id, {
                              targetMealIndex: Number(event.target.value),
                            })
                          }
                        >
                          {todayMeals.map((existingMeal, index) => (
                            <option key={`target-${index}`} value={index}>
                              {formatMealOptionLabel(existingMeal)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className={styles.field}>
                        <label
                          htmlFor={`meal-update-mode-${meal.id}`}
                          className={styles.label}
                        >
                          Update action
                        </label>
                        <select
                          id={`meal-update-mode-${meal.id}`}
                          className={styles.select}
                          value={meal.updateMode}
                          onChange={(event) =>
                            updateMeal(meal.id, {
                              updateMode: event.target.value as MealUpdateMode,
                            })
                          }
                        >
                          <option value="add">Add to meal</option>
                          <option value="replace">Replace meal</option>
                        </select>
                      </div>
                    </>
                  ) : (
                    <div className={styles.field}>
                      <label
                        htmlFor={`meal-type-${meal.id}`}
                        className={styles.label}
                      >
                        Meal type
                      </label>
                      <select
                        id={`meal-type-${meal.id}`}
                        className={styles.select}
                        value={meal.type}
                        onChange={(event) =>
                          updateMeal(meal.id, {
                            type: event.target.value as MealType,
                          })
                        }
                      >
                        <option value="breakfast">Breakfast</option>
                        <option value="brunch">Brunch</option>
                        <option value="lunch">Lunch</option>
                        <option value="dinner">Dinner</option>
                        <option value="snack">Snack</option>
                      </select>
                    </div>
                  )}

                  <div className={styles.field}>
                    <label
                      htmlFor={`meal-time-${meal.id}`}
                      className={styles.label}
                    >
                      Meal time
                    </label>
                    <input
                      id={`meal-time-${meal.id}`}
                      type="time"
                      className={styles.input}
                      value={meal.time}
                      onChange={(event) =>
                        updateMeal(meal.id, { time: event.target.value })
                      }
                    />
                  </div>

                  <div className={`${styles.field} ${styles.fullWidth}`}>
                    <label
                      htmlFor={`meal-food-${meal.id}`}
                      className={styles.label}
                    >
                      Food eaten
                    </label>
                    <input
                      id={`meal-food-${meal.id}`}
                      type="text"
                      placeholder="e.g. Porridge and berries"
                      className={styles.input}
                      value={meal.food}
                      onChange={(event) =>
                        updateMeal(meal.id, { food: event.target.value })
                      }
                    />
                  </div>

                  <button
                    type="button"
                    className={styles.removeButton}
                    onClick={() =>
                      setMeals((currentList) =>
                        currentList.filter((item) => item.id !== meal.id),
                      )
                    }
                  >
                    Remove meal
                  </button>
                </div>
              ))}

              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() =>
                  setMeals((currentList) => [...currentList, createEmptyMeal()])
                }
              >
                + Log meal
              </button>
            </div>
          </div>

          <div className={styles.dailyGroup}>
            <span className={styles.groupTitle}>Day &amp; cycle</span>
            <div className={styles.fieldGrid}>
              <div className={styles.field}>
                <label htmlFor="day-type-select" className={styles.label}>
                  Day type
                </label>
                <select
                  id="day-type-select"
                  className={styles.select}
                  value={dayType}
                  onChange={(event) =>
                    setDayType(event.target.value as DayType)
                  }
                >
                  <option value="">Select day type</option>
                  <option value="work_day">Work day</option>
                  <option value="day_off">Day off</option>
                </select>
              </div>

              <div className={styles.field}>
                <label htmlFor="stress-level-select" className={styles.label}>
                  Stress level
                </label>
                <select
                  id="stress-level-select"
                  className={styles.select}
                  value={stressLevel}
                  onChange={(event) =>
                    setStressLevel(event.target.value as StressLevel)
                  }
                >
                  <option value="">Select stress level</option>
                  <option value="low">Low</option>
                  <option value="moderate">Moderate</option>
                  <option value="high">High</option>
                </select>
              </div>

              <div className={`${styles.field} ${styles.fullWidth}`}>
                <label htmlFor="cycle-day-input" className={styles.label}>
                  Cycle day
                </label>
                <div className={styles.cycleRow}>
                  <input
                    id="cycle-day-input"
                    type="number"
                    min={1}
                    max={40}
                    step={1}
                    className={`${styles.input} ${styles.cycleInput}`}
                    value={cycleDay}
                    onChange={(event) => setCycleDay(event.target.value)}
                  />
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => setCycleDay("1")}
                  >
                    Started period (Day 1)
                  </button>
                </div>
              </div>
            </div>
          </div>
        </fieldset>

        <button
          type="submit"
          className={styles.submitButton}
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? "Saving..." : "Save check-in"}
        </button>
      </form>
    </section>
  );
}
