"use client";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import {
  DEFAULT_CONTEXT_FIELDS,
  DEFAULT_DAILY_SECTIONS,
  MIGRAINE_SYMPTOM_FLAGS,
} from "@/components/checkin/checkinConfig";
import {
  HEAD_STATUS_OPTIONS,
  HEADACHE_INTENSITY_OPTIONS,
  MEAL_TYPE_OPTIONS,
  MEDICATION_RESPONSE_OPTIONS,
  type MedicationDraft,
  type MedicationResponse,
  type SymptomDraft,
} from "@/components/checkin/checkinOptions";
import { ConfigField } from "@/components/form/ConfigField";
import {
  Button,
  CheckboxField,
  SelectField,
  TextField,
} from "@/components/form/FormFields";
import type {
  DailyLogDraft,
  EpisodeDraft,
  ExtractedReviewDraft,
} from "@/lib/checkinDraft";
import type { EpisodeStatus, HeadacheIntensity } from "@/lib/checkins";
import type { MealDraft, MealType } from "@/lib/meals";
import styles from "./ExtractionReviewDialog.module.scss";

const ALL_DAILY_FIELD_CONFIGS = [
  ...DEFAULT_DAILY_SECTIONS.flatMap((section) => section.fields),
  ...DEFAULT_CONTEXT_FIELDS,
];

interface ExtractionReviewDialogProps {
  review: ExtractedReviewDraft;
  isSubmitting: boolean;
  validationError: string | null;
  onChange: (nextReview: ExtractedReviewDraft) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ExtractionReviewDialog({
  review,
  isSubmitting,
  validationError,
  onChange,
  onConfirm,
  onCancel,
}: ExtractionReviewDialogProps) {
  function updateEpisode(patch: Partial<EpisodeDraft>) {
    onChange({ ...review, episode: { ...review.episode, ...patch } });
  }

  function updateDailyLog(patch: Partial<DailyLogDraft>) {
    onChange({ ...review, dailyLog: { ...review.dailyLog, ...patch } });
  }

  function updateMedication(index: number, patch: Partial<MedicationDraft>) {
    const nextMedications = review.episode.medications.map((entry, idx) =>
      idx === index ? { ...entry, ...patch } : entry,
    );
    updateEpisode({ medications: nextMedications });
  }

  function removeMedication(index: number) {
    const remaining = review.episode.medications.filter(
      (_, idx) => idx !== index,
    );
    updateEpisode({
      medications: remaining,
      medicationTaken: remaining.length > 0,
    });
  }

  function updateSymptom(index: number, patch: Partial<SymptomDraft>) {
    const nextSymptoms = review.episode.otherSymptoms.map((entry, idx) =>
      idx === index ? { ...entry, ...patch } : entry,
    );
    updateEpisode({ otherSymptoms: nextSymptoms });
  }

  function removeSymptom(index: number) {
    updateEpisode({
      otherSymptoms: review.episode.otherSymptoms.filter(
        (_, idx) => idx !== index,
      ),
    });
  }

  function updateMeal(index: number, patch: Partial<MealDraft>) {
    const nextMeals = review.dailyLog.meals.map((meal, idx) =>
      idx === index ? { ...meal, ...patch } : meal,
    );
    updateDailyLog({ meals: nextMeals });
  }

  function removeMeal(index: number) {
    updateDailyLog({
      meals: review.dailyLog.meals.filter((_, idx) => idx !== index),
    });
  }

  const visibleDailyConfigs = ALL_DAILY_FIELD_CONFIGS.filter((config) =>
    review.extractedDailyKeys.has(config.key),
  );

  const visibleEpisodeFlags =
    review.episode.status === "migraine"
      ? MIGRAINE_SYMPTOM_FLAGS.filter((flag) =>
          review.extractedEpisodeFlags.has(flag.key),
        )
      : [];

  const hasExtractedMedications =
    review.episode.medicationTaken && review.episode.medications.length > 0;

  const hasAnyStructuredField =
    review.hasEpisode ||
    visibleDailyConfigs.length > 0 ||
    review.hasCycleDay ||
    review.hasMeals;

  return (
    <ConfirmDialog
      title="Review extracted details"
      onCancel={onCancel}
      actions={
        <>
          <Button
            variant="primary"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            onClick={onConfirm}
          >
            {isSubmitting ? "Saving..." : "Confirm and save"}
          </Button>
          <Button
            variant="secondary"
            disabled={isSubmitting}
            onClick={onCancel}
          >
            Cancel
          </Button>
        </>
      }
    >
      <p className={styles.intro}>
        {hasAnyStructuredField
          ? "Check or adjust the details picked up from your note. Clear any field you do not want to save."
          : "No structured fields were detected, so confirming will save your note as written."}
      </p>

      {validationError !== null && (
        <div className={styles.errorAlert} role="alert">
          {validationError}
        </div>
      )}

      {hasAnyStructuredField && (
        <div className={styles.fieldGrid}>
          {review.hasEpisode && (
            <SelectField<EpisodeStatus | "">
              id="review-episode-status"
              label="Head status"
              value={review.episode.status ?? ""}
              options={HEAD_STATUS_OPTIONS}
              placeholderOption="Not recorded"
              onChange={(nextStatus) =>
                updateEpisode({
                  status: nextStatus === "" ? null : nextStatus,
                })
              }
            />
          )}

          {review.episode.status === "migraine" && review.hasPainSeverity && (
            <TextField
              id="review-pain-severity"
              label="Pain severity (1 to 10)"
              type="number"
              min={1}
              max={10}
              step={1}
              value={review.painSeverityInput}
              onChange={(nextValue) =>
                onChange({ ...review, painSeverityInput: nextValue })
              }
            />
          )}

          {review.episode.status === "headache" &&
            review.hasHeadacheIntensity && (
              <SelectField<HeadacheIntensity>
                id="review-headache-intensity"
                label="Headache intensity"
                value={review.episode.headacheIntensity}
                options={HEADACHE_INTENSITY_OPTIONS}
                onChange={(nextIntensity) =>
                  updateEpisode({ headacheIntensity: nextIntensity })
                }
              />
            )}

          {review.hasDurationHours && (
            <TextField
              id="review-duration-hours"
              label="Duration (hours)"
              type="number"
              min={0}
              max={168}
              step={0.25}
              value={review.episode.durationHours}
              onChange={(nextValue) =>
                updateEpisode({ durationHours: nextValue })
              }
            />
          )}

          {review.hasDurationPreMeds && (
            <TextField
              id="review-duration-pre-meds"
              label="Before meds (hours)"
              type="number"
              min={0}
              max={168}
              step={0.25}
              value={review.episode.durationPreMedsHours}
              onChange={(nextValue) =>
                updateEpisode({ durationPreMedsHours: nextValue })
              }
            />
          )}

          {review.hasDurationPostMeds && (
            <TextField
              id="review-duration-post-meds"
              label="After meds (hours)"
              type="number"
              min={0}
              max={168}
              step={0.25}
              value={review.episode.durationPostMedsHours}
              onChange={(nextValue) =>
                updateEpisode({ durationPostMedsHours: nextValue })
              }
            />
          )}

          {visibleDailyConfigs.map((config) => (
            <ConfigField
              key={config.key}
              idPrefix="review-"
              config={config}
              draft={review.dailyLog}
              onChange={updateDailyLog}
            />
          ))}

          {review.hasCycleDay && (
            <TextField
              id="review-cycle-day"
              label="Cycle day"
              type="number"
              min={1}
              max={40}
              step={1}
              value={review.dailyLog.cycleDay}
              onChange={(nextValue) =>
                updateDailyLog({ cycleDay: nextValue })
              }
            />
          )}
        </div>
      )}

      {visibleEpisodeFlags.length > 0 && (
        <div className={styles.checkboxRow}>
          {visibleEpisodeFlags.map((flag) => (
            <CheckboxField
              key={flag.key}
              label={flag.label}
              checked={review.episode[flag.key]}
              onChange={(checked) => updateEpisode({ [flag.key]: checked })}
            />
          ))}
        </div>
      )}

      {hasExtractedMedications && (
        <div className={styles.subSection}>
          <p className={styles.subHeading}>Medications</p>
          {review.episode.medications.map((medication, index) => (
            <div key={medication.id} className={styles.itemCard}>
              <TextField
                id={`review-med-name-${medication.id}`}
                label="Medication name"
                value={medication.name}
                onChange={(nextValue) =>
                  updateMedication(index, { name: nextValue })
                }
              />
              <TextField
                id={`review-med-dose-${medication.id}`}
                label="Dose"
                value={medication.dose}
                onChange={(nextValue) =>
                  updateMedication(index, { dose: nextValue })
                }
              />
              <SelectField<MedicationResponse>
                id={`review-med-responsive-${medication.id}`}
                label="Responsive"
                value={medication.responsive}
                options={MEDICATION_RESPONSE_OPTIONS}
                onChange={(nextValue) =>
                  updateMedication(index, { responsive: nextValue })
                }
              />
              <Button
                variant="danger"
                onClick={() => removeMedication(index)}
              >
                Remove
              </Button>
            </div>
          ))}
        </div>
      )}

      {review.episode.otherSymptoms.length > 0 && (
        <div className={styles.subSection}>
          <p className={styles.subHeading}>Other symptoms</p>
          {review.episode.otherSymptoms.map((symptom, index) => (
            <div key={symptom.id} className={styles.itemCard}>
              <TextField
                id={`review-sym-name-${symptom.id}`}
                label="Symptom name"
                value={symptom.key}
                onChange={(nextValue) =>
                  updateSymptom(index, { key: nextValue })
                }
              />
              <TextField
                id={`review-sym-detail-${symptom.id}`}
                label="Symptom detail"
                value={symptom.value}
                onChange={(nextValue) =>
                  updateSymptom(index, { value: nextValue })
                }
              />
              <Button variant="danger" onClick={() => removeSymptom(index)}>
                Remove
              </Button>
            </div>
          ))}
        </div>
      )}

      {review.hasMeals && review.dailyLog.meals.length > 0 && (
        <div className={styles.subSection}>
          <p className={styles.subHeading}>Meals</p>
          {review.dailyLog.meals.map((meal, index) => (
            <div key={meal.id} className={styles.itemCard}>
              <SelectField<MealType>
                id={`review-meal-type-${meal.id}`}
                label="Meal type"
                value={meal.type}
                options={MEAL_TYPE_OPTIONS}
                onChange={(nextValue) =>
                  updateMeal(index, { type: nextValue })
                }
              />
              <TextField
                id={`review-meal-time-${meal.id}`}
                label="Meal time"
                type="time"
                value={meal.time}
                onChange={(nextValue) =>
                  updateMeal(index, { time: nextValue })
                }
              />
              <TextField
                id={`review-meal-food-${meal.id}`}
                label="Food eaten"
                fullWidth
                value={meal.food}
                onChange={(nextValue) =>
                  updateMeal(index, { food: nextValue })
                }
              />
              <Button variant="danger" onClick={() => removeMeal(index)}>
                Remove
              </Button>
            </div>
          ))}
        </div>
      )}
    </ConfirmDialog>
  );
}
