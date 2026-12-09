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
  type MedicationDraft,
  type SymptomDraft,
} from "@/components/checkin/checkinOptions";
import { DurationField } from "@/components/checkin/fields/DurationField";
import { MealCard } from "@/components/checkin/fields/MealCard";
import { MedicationCard } from "@/components/checkin/fields/MedicationCard";
import { SymptomCard } from "@/components/checkin/fields/SymptomCard";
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
import type { MealDraft } from "@/lib/meals";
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

  function updateMedication(
    medicationId: string,
    patch: Partial<MedicationDraft>,
  ) {
    updateEpisode({
      medications: review.episode.medications.map((entry) =>
        entry.id === medicationId ? { ...entry, ...patch } : entry,
      ),
    });
  }

  function removeMedication(medicationId: string) {
    const remaining = review.episode.medications.filter(
      (entry) => entry.id !== medicationId,
    );
    updateEpisode({
      medications: remaining,
      medicationTaken: remaining.length > 0,
    });
  }

  function updateSymptom(symptomId: string, patch: Partial<SymptomDraft>) {
    updateEpisode({
      otherSymptoms: review.episode.otherSymptoms.map((entry) =>
        entry.id === symptomId ? { ...entry, ...patch } : entry,
      ),
    });
  }

  function updateMeal(mealId: string, patch: Partial<MealDraft>) {
    updateDailyLog({
      meals: review.dailyLog.meals.map((meal) =>
        meal.id === mealId ? { ...meal, ...patch } : meal,
      ),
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
            <DurationField
              id="review-duration-hours"
              label="Duration (hours)"
              value={review.episode.durationHours}
              onChange={(durationHours) => updateEpisode({ durationHours })}
            />
          )}

          {review.hasDurationPreMeds && (
            <DurationField
              id="review-duration-pre-meds"
              label="Before meds (hours)"
              value={review.episode.durationPreMedsHours}
              onChange={(durationPreMedsHours) =>
                updateEpisode({ durationPreMedsHours })
              }
            />
          )}

          {review.hasDurationPostMeds && (
            <DurationField
              id="review-duration-post-meds"
              label="After meds (hours)"
              value={review.episode.durationPostMedsHours}
              onChange={(durationPostMedsHours) =>
                updateEpisode({ durationPostMedsHours })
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
              onChange={(cycleDay) => updateDailyLog({ cycleDay })}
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
          {review.episode.medications.map((medication) => (
            <MedicationCard
              key={medication.id}
              medication={medication}
              idPrefix="review-"
              className={styles.itemCard}
              onChange={(patch) => updateMedication(medication.id, patch)}
              onRemove={() => removeMedication(medication.id)}
            />
          ))}
        </div>
      )}

      {review.episode.otherSymptoms.length > 0 && (
        <div className={styles.subSection}>
          <p className={styles.subHeading}>Other symptoms</p>
          {review.episode.otherSymptoms.map((symptom) => (
            <SymptomCard
              key={symptom.id}
              symptom={symptom}
              idPrefix="review-"
              className={styles.itemCard}
              onChange={(patch) => updateSymptom(symptom.id, patch)}
              onRemove={() =>
                updateEpisode({
                  otherSymptoms: review.episode.otherSymptoms.filter(
                    (entry) => entry.id !== symptom.id,
                  ),
                })
              }
            />
          ))}
        </div>
      )}

      {review.hasMeals && review.dailyLog.meals.length > 0 && (
        <div className={styles.subSection}>
          <p className={styles.subHeading}>Meals</p>
          {review.dailyLog.meals.map((meal) => (
            <MealCard
              key={meal.id}
              meal={meal}
              idPrefix="review-"
              className={styles.itemCard}
              onChange={(patch) => updateMeal(meal.id, patch)}
              onRemove={() =>
                updateDailyLog({
                  meals: review.dailyLog.meals.filter(
                    (entry) => entry.id !== meal.id,
                  ),
                })
              }
            />
          ))}
        </div>
      )}
    </ConfirmDialog>
  );
}
