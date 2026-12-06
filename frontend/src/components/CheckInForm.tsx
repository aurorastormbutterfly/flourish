"use client";

import { useEffect, useState, type FormEvent } from "react";

import { CheckInDialogs } from "@/components/checkin/CheckInDialogs";
import { DailyLogSection } from "@/components/checkin/DailyLogSection";
import { EpisodeDetailsSection } from "@/components/checkin/EpisodeDetailsSection";
import { HEAD_STATUS_OPTIONS } from "@/components/checkin/checkinOptions";
import { Button } from "@/components/form/FormFields";
import { ApiError } from "@/lib/api";
import {
  buildCheckInPayload,
  createInitialDailyLogDraft,
  createInitialEpisodeDraft,
  type DailyLogDraft,
  type EpisodeDraft,
} from "@/lib/checkinDraft";
import {
  CheckInConflictError,
  type CheckInCreatePayload,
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

interface CheckInFormProps {
  suggestedCycleDay: number | null;
  todayMeals?: LoggedMeal[];
  onSubmitCheckIn: (payload: CheckInCreatePayload) => Promise<void>;
}

export function CheckInForm({
  suggestedCycleDay,
  todayMeals = [],
  onSubmitCheckIn,
}: CheckInFormProps) {
  const [episodeDraft, setEpisodeDraft] = useState<EpisodeDraft>(
    createInitialEpisodeDraft,
  );
  const [dailyLogDraft, setDailyLogDraft] = useState<DailyLogDraft>(() =>
    createInitialDailyLogDraft(suggestedCycleDay),
  );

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

  async function submitPayload(payload: CheckInCreatePayload) {
    setIsSubmitting(true);
    try {
      await onSubmitCheckIn(payload);
      setPendingConflicts([]);
      setPendingPayload(null);
      resetDuplicateMealQueue();
      setEpisodeDraft(createInitialEpisodeDraft());
      setDailyLogDraft((current) => ({
        ...createInitialDailyLogDraft(suggestedCycleDay),
        cycleDay: current.cycleDay,
      }));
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

  async function validateAndSubmit(mealDraftsOverride?: MealDraft[]) {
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
    await submitPayload({ ...pendingPayload, on_conflict: "replace" });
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
        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>How is your head today?</legend>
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

        <DailyLogSection
          draft={dailyLogDraft}
          todayMeals={todayMeals}
          onChange={updateDailyLogDraft}
        />

        <Button
          type="submit"
          variant="primary"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? "Saving..." : "Save check-in"}
        </Button>
      </form>
    </section>
  );
}
