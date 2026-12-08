"use client";

import { useEffect, useState, type FormEvent } from "react";

import { CheckInDialogs } from "@/components/checkin/CheckInDialogs";
import {
  DailyLogSection,
  type DailyLogGroupId,
} from "@/components/checkin/DailyLogSection";
import { EpisodeDetailsSection } from "@/components/checkin/EpisodeDetailsSection";
import { ExtractionReviewDialog } from "@/components/checkin/ExtractionReviewDialog";
import { FreeTextNoteSection } from "@/components/checkin/FreeTextNoteSection";
import { HEAD_STATUS_OPTIONS } from "@/components/checkin/checkinOptions";
import { Button } from "@/components/form/FormFields";
import { ApiError } from "@/lib/api";
import {
  buildCheckInPayload,
  buildExtractionReviewPayload,
  createExtractionReviewDraft,
  createInitialDailyLogDraft,
  createInitialEpisodeDraft,
  type DailyLogDraft,
  type EpisodeDraft,
  type ExtractedReviewDraft,
} from "@/lib/checkinDraft";
import {
  CheckInConflictError,
  type CheckInCreatePayload,
  type CheckInExtractionResponse,
  type EpisodeStatus,
  type FieldConflict,
} from "@/lib/checkins";
import {
  findDuplicateMealTypeMatch,
  type DuplicateMealMatch,
  type LoggedMeal,
  type MealDraft,
} from "@/lib/meals";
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
  const [freeTextNote, setFreeTextNote] = useState("");
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractionError, setExtractionError] = useState<string | null>(null);
  const [pendingReviewDraft, setPendingReviewDraft] =
    useState<ExtractedReviewDraft | null>(null);
  const [reviewValidationError, setReviewValidationError] = useState<
    string | null
  >(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [pendingConflicts, setPendingConflicts] = useState<FieldConflict[]>([]);
  const [pendingPayload, setPendingPayload] =
    useState<CheckInCreatePayload | null>(null);
  const [pendingMealMatch, setPendingMealMatch] =
    useState<DuplicateMealMatch | null>(null);
  const [resolvedMealDrafts, setResolvedMealDrafts] = useState<
    MealDraft[] | null
  >(null);
  const [acknowledgedDuplicateIds, setAcknowledgedDuplicateIds] = useState<
    ReadonlySet<string>
  >(() => new Set());

  useEffect(() => {
    if (suggestedCycleDay !== null) {
      setDailyLogDraft((current) =>
        current.cycleDay === ""
          ? { ...current, cycleDay: String(suggestedCycleDay) }
          : current,
      );
    }
  }, [suggestedCycleDay]);

  function updateEpisodeDraft(patch: Partial<EpisodeDraft>) {
    setEpisodeDraft((current) => ({ ...current, ...patch }));
  }

  function updateDailyLogDraft(patch: Partial<DailyLogDraft>) {
    setDailyLogDraft((current) => ({ ...current, ...patch }));
  }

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

  function resetDuplicateMealQueue() {
    setPendingMealMatch(null);
    setResolvedMealDrafts(null);
    setAcknowledgedDuplicateIds(new Set());
  }

  function handleNoteChange(nextNote: string) {
    setFreeTextNote(nextNote);
    setExtractionError(null);
  }

  async function handleExtractNote() {
    if (!onExtractNote || !freeTextNote.trim()) {
      return;
    }
    setIsExtracting(true);
    setExtractionError(null);
    setReviewValidationError(null);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const extracted = await onExtractNote(freeTextNote.trim());
      setPendingReviewDraft(createExtractionReviewDraft(extracted));
    } catch (error) {
      if (error instanceof ApiError) {
        setExtractionError(error.message);
      } else {
        setExtractionError(
          "Unable to extract details from your note right now. You can still fill in the form below.",
        );
      }
    } finally {
      setIsExtracting(false);
    }
  }

  async function submitPayload(
    payload: CheckInCreatePayload,
    options: { fromFreeText?: boolean } = {},
  ) {
    setIsSubmitting(true);
    try {
      await onSubmitCheckIn(payload);
      setPendingConflicts([]);
      setPendingPayload(null);
      resetDuplicateMealQueue();
      if (options.fromFreeText) {
        setPendingReviewDraft(null);
        setReviewValidationError(null);
        setFreeTextNote("");
        setExtractionError(null);
      } else {
        setEpisodeDraft(createInitialEpisodeDraft());
        setDailyLogDraft((current) => ({
          ...createInitialDailyLogDraft(suggestedCycleDay),
          cycleDay: current.cycleDay,
        }));
        setActiveManualSection(null);
      }
      setSuccessMessage("Check-in saved.");
    } catch (error) {
      if (error instanceof CheckInConflictError) {
        setPendingReviewDraft(null);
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

  async function validateAndSubmit(mealDraftsOverride?: MealDraft[]) {
    if (pendingReviewDraft !== null) {
      const builtReview = buildExtractionReviewPayload(
        pendingReviewDraft,
        todayMeals,
        mealDraftsOverride,
      );
      if (!builtReview.ok) {
        setReviewValidationError(builtReview.error);
        return;
      }
      await submitPayload(builtReview.payload, { fromFreeText: true });
      return;
    }

    const built = buildCheckInPayload(
      episodeDraft,
      dailyLogDraft,
      todayMeals,
      mealDraftsOverride,
    );
    if (!built.ok) {
      setErrorMessage(built.error);
      return;
    }
    await submitPayload(built.payload);
  }

  async function handleConfirmReview() {
    if (pendingReviewDraft === null) {
      return;
    }
    setReviewValidationError(null);
    setErrorMessage(null);
    setSuccessMessage(null);

    const duplicateMatch = findDuplicateMealTypeMatch(
      todayMeals,
      pendingReviewDraft.dailyLog.meals,
    );
    if (duplicateMatch !== null) {
      setResolvedMealDrafts(pendingReviewDraft.dailyLog.meals);
      setPendingMealMatch(duplicateMatch);
      return;
    }

    await validateAndSubmit();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setPendingConflicts([]);
    setPendingPayload(null);
    resetDuplicateMealQueue();

    const duplicateMatch = findDuplicateMealTypeMatch(
      todayMeals,
      dailyLogDraft.meals,
    );
    if (duplicateMatch !== null) {
      setResolvedMealDrafts(dailyLogDraft.meals);
      setPendingMealMatch(duplicateMatch);
      return;
    }

    await validateAndSubmit();
  }

  async function handleResolveDuplicateMeal(
    resolution: "add_to_existing" | "keep_separate",
  ) {
    if (pendingMealMatch === null) {
      return;
    }

    const workingDrafts = resolvedMealDrafts ?? dailyLogDraft.meals;
    const nextDrafts: MealDraft[] =
      resolution === "add_to_existing"
        ? workingDrafts.map((draft) =>
            draft.id === pendingMealMatch.draftId
              ? {
                  ...draft,
                  updateExisting: true,
                  targetMealIndex: pendingMealMatch.existingIndex,
                  updateMode: "add",
                }
              : draft,
          )
        : workingDrafts;

    const nextAcknowledged = new Set(acknowledgedDuplicateIds);
    nextAcknowledged.add(pendingMealMatch.draftId);

    const nextDuplicate = findDuplicateMealTypeMatch(
      todayMeals,
      nextDrafts,
      nextAcknowledged,
    );
    if (nextDuplicate !== null) {
      setResolvedMealDrafts(nextDrafts);
      setAcknowledgedDuplicateIds(nextAcknowledged);
      setPendingMealMatch(nextDuplicate);
      return;
    }

    resetDuplicateMealQueue();
    await validateAndSubmit(nextDrafts);
  }

  async function handleConfirmReplace() {
    if (pendingPayload === null) {
      return;
    }
    setErrorMessage(null);
    await submitPayload(
      { ...pendingPayload, on_conflict: "replace" },
      { fromFreeText: pendingPayload.source === "free_text" },
    );
  }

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

      {pendingReviewDraft !== null && pendingMealMatch === null && (
        <ExtractionReviewDialog
          review={pendingReviewDraft}
          isSubmitting={isSubmitting}
          validationError={reviewValidationError}
          onChange={setPendingReviewDraft}
          onConfirm={() => void handleConfirmReview()}
          onCancel={() => {
            setPendingReviewDraft(null);
            setReviewValidationError(null);
          }}
        />
      )}

      <CheckInDialogs
        pendingMealMatch={pendingMealMatch}
        pendingConflicts={pendingConflicts}
        isSubmitting={isSubmitting}
        onResolveMeal={(resolution) =>
          void handleResolveDuplicateMeal(resolution)
        }
        onCancelMeal={resetDuplicateMealQueue}
        onConfirmReplace={() => void handleConfirmReplace()}
        onCancelReplace={() => {
          setPendingConflicts([]);
          setPendingPayload(null);
        }}
      />

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {onExtractNote !== undefined && (
          <FreeTextNoteSection
            noteText={freeTextNote}
            isExtracting={isExtracting}
            extractionError={extractionError}
            onNoteChange={handleNoteChange}
            onExtract={() => void handleExtractNote()}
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
                  onChange={updateEpisodeDraft}
                />
              </>
            ) : (
              <DailyLogSection
                draft={dailyLogDraft}
                todayMeals={todayMeals}
                activeGroup={activeManualSection}
                onChange={updateDailyLogDraft}
              />
            )}

            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? "Saving..." : "Save check-in"}
            </Button>
          </div>
        )}
      </form>
    </section>
  );
}
