"use client";

import { useEffect, useState, type SubmitEvent } from "react";

import {
  DailyLogSection,
  type DailyLogGroupId,
} from "@/components/checkin/DailyLogSection";
import { DuplicateMealDialog } from "@/components/checkin/DuplicateMealDialog";
import { EpisodeDetailsSection } from "@/components/checkin/EpisodeDetailsSection";
import { ExtractionReviewDialog } from "@/components/checkin/ExtractionReviewDialog";
import { FreeTextNoteSection } from "@/components/checkin/FreeTextNoteSection";
import { OverwriteConflictDialog } from "@/components/checkin/OverwriteConflictDialog";
import { HEAD_STATUS_OPTIONS } from "@/components/checkin/checkinOptions";
import { useCheckInSubmission } from "@/components/checkin/useCheckInSubmission";
import { useFreeTextExtraction } from "@/components/checkin/useFreeTextExtraction";
import { Button } from "@/components/form/FormFields";
import {
  buildCheckInPayload,
  createInitialDailyLogDraft,
  createInitialEpisodeDraft,
  type DailyLogDraft,
  type EpisodeDraft,
} from "@/lib/checkinDraft";
import { buildFreeTextUpdateReviewPayload } from "@/lib/freeTextUpdateReviewDraft";
import type {
  CheckInCreatePayload,
  CheckInExtractionResponse,
  EpisodeStatus,
} from "@/lib/checkinTypes";
import type { LoggedMeal } from "@/lib/meals";
import styles from "./CheckInForm.module.scss";

type ManualSectionId = "symptoms" | DailyLogGroupId;

const MANUAL_SECTION_OPTIONS: ReadonlyArray<{
  id: ManualSectionId;
  label: string;
}> = [
  { id: "symptoms", label: "Symptoms" },
  { id: "sleep", label: "Sleep" },
  { id: "movement_hydration", label: "Movement & hydration" },
  { id: "meals", label: "Meals" },
  { id: "day_cycle", label: "Day & cycle" },
];

interface CheckInFormProps {
  suggestedCycleDay: number | null;
  todayMeals?: LoggedMeal[];
  onExtractNote?: (rawText: string) => Promise<CheckInExtractionResponse>;
  onSubmitCheckIn: (payload: CheckInCreatePayload) => Promise<void>;
}

export function CheckInForm({
  suggestedCycleDay,
  todayMeals = [],
  onExtractNote,
  onSubmitCheckIn,
}: CheckInFormProps) {
  const [activeManualSection, setActiveManualSection] =
    useState<ManualSectionId | null>(null);
  const [episodeDraft, setEpisodeDraft] = useState<EpisodeDraft>(
    createInitialEpisodeDraft,
  );
  const [dailyLogDraft, setDailyLogDraft] = useState<DailyLogDraft>(() =>
    createInitialDailyLogDraft(suggestedCycleDay),
  );

  const submission = useCheckInSubmission({ todayMeals, onSubmitCheckIn });
  const extraction = useFreeTextExtraction({
    onExtractNote,
    onBeforeExtract: submission.clearFeedback,
  });

  useEffect(() => {
    if (suggestedCycleDay !== null) {
      setDailyLogDraft((current) =>
        current.cycleDay === ""
          ? { ...current, cycleDay: String(suggestedCycleDay) }
          : current,
      );
    }
  }, [suggestedCycleDay]);

  function handleToggleStatus(targetStatus: EpisodeStatus) {
    setEpisodeDraft((current) => {
      const nextStatus = current.status === targetStatus ? null : targetStatus;
      const medications =
        nextStatus === "headache"
          ? current.medications.map((entry) => ({
              ...entry,
              category: "painkiller" as const,
            }))
          : current.medications;
      return { ...current, status: nextStatus, medications };
    });
  }

  function handleConfirmReview() {
    const review = extraction.pendingReviewDraft;
    if (review === null) {
      return;
    }
    extraction.setReviewValidationError(null);
    void submission.submitFlow({
      meals: review.dailyLog.meals,
      buildPayload: (mealsOverride) =>
        buildFreeTextUpdateReviewPayload(review, todayMeals, mealsOverride),
      onValidationError: extraction.setReviewValidationError,
      onConflict: extraction.dismissReview,
      onSuccess: extraction.clearAfterSave,
    });
  }

  function handleManualSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void submission.submitFlow({
      meals: dailyLogDraft.meals,
      buildPayload: (mealsOverride) =>
        buildCheckInPayload(episodeDraft, dailyLogDraft, todayMeals, mealsOverride),
      onSuccess: () => {
        setEpisodeDraft(createInitialEpisodeDraft());
        setDailyLogDraft((current) => ({
          ...createInitialDailyLogDraft(suggestedCycleDay),
          cycleDay: current.cycleDay,
        }));
        setActiveManualSection(null);
      },
    });
  }

  return (
    <section className={styles.card} aria-labelledby="checkin-form-heading">
      <h2 id="checkin-form-heading" className={styles.heading}>
        Log a check-in
      </h2>

      {submission.errorMessage !== null && (
        <div
          className={`${styles.statusAlert} ${styles.statusError}`}
          role="alert"
        >
          {submission.errorMessage}
        </div>
      )}

      {submission.successMessage !== null && (
        <div
          className={`${styles.statusAlert} ${styles.statusSuccess}`}
          role="status"
        >
          {submission.successMessage}
        </div>
      )}

      {extraction.pendingReviewDraft !== null &&
        submission.pendingMealMatch === null && (
          <ExtractionReviewDialog
            review={extraction.pendingReviewDraft}
            isSubmitting={submission.isSubmitting}
            validationError={extraction.reviewValidationError}
            onChange={extraction.setPendingReviewDraft}
            onConfirm={handleConfirmReview}
            onCancel={extraction.dismissReview}
          />
        )}

      {submission.pendingMealMatch !== null && (
        <DuplicateMealDialog
          mealMatch={submission.pendingMealMatch}
          isSubmitting={submission.isSubmitting}
          onResolve={(resolution) =>
            void submission.resolveDuplicateMeal(resolution)
          }
          onCancel={submission.cancelDuplicateMeal}
        />
      )}

      {submission.pendingConflicts.length > 0 && (
        <OverwriteConflictDialog
          conflicts={submission.pendingConflicts}
          isSubmitting={submission.isSubmitting}
          onConfirm={() => void submission.confirmReplaceConflict()}
          onCancel={submission.cancelConflictModal}
        />
      )}

      <form className={styles.form} onSubmit={handleManualSubmit} noValidate>
        {onExtractNote !== undefined && (
          <FreeTextNoteSection
            noteText={extraction.noteText}
            isExtracting={extraction.isExtracting}
            extractionError={extraction.extractionError}
            onNoteChange={extraction.handleNoteChange}
            onExtract={() => void extraction.extractNote()}
          />
        )}

        <div className={styles.manualPicker}>
          <p className={styles.manualPickerLabel}>Or log a section manually</p>
          <div
            className={styles.sectionChips}
            role="group"
            aria-label="Manual log sections"
          >
            {MANUAL_SECTION_OPTIONS.map((section) => {
              const isOpen = activeManualSection === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  aria-pressed={isOpen}
                  className={`${styles.sectionChip} ${isOpen ? styles.sectionChipActive : ""}`}
                  onClick={() =>
                    setActiveManualSection((current) =>
                      current === section.id ? null : section.id,
                    )
                  }
                >
                  {section.label}
                </button>
              );
            })}
          </div>
        </div>

        {activeManualSection !== null && (
          <div className={styles.manualPanel}>
            {activeManualSection === "symptoms" ? (
              <>
                <fieldset className={styles.fieldset}>
                  <legend className={styles.legend}>
                    How is your head today?
                  </legend>
                  <div className={styles.choiceGrid}>
                    {HEAD_STATUS_OPTIONS.map((option) => {
                      const isSelected = episodeDraft.status === option.value;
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

                <EpisodeDetailsSection
                  draft={episodeDraft}
                  onChange={(patch) =>
                    setEpisodeDraft((current) => ({ ...current, ...patch }))
                  }
                />
              </>
            ) : (
              <DailyLogSection
                draft={dailyLogDraft}
                todayMeals={todayMeals}
                activeGroup={activeManualSection}
                onChange={(patch) =>
                  setDailyLogDraft((current) => ({ ...current, ...patch }))
                }
              />
            )}

            <Button
              type="submit"
              variant="primary"
              disabled={submission.isSubmitting}
              aria-busy={submission.isSubmitting}
            >
              {submission.isSubmitting ? "Saving..." : "Save check-in"}
            </Button>
          </div>
        )}
      </form>
    </section>
  );
}
