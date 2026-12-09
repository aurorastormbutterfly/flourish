import { useRef, useState } from "react";

import { ApiError } from "@/lib/api";
import type { BuildPayloadResult } from "@/lib/checkinDraft";
import { CheckInConflictError } from "@/lib/checkins";
import type { CheckInCreatePayload, FieldConflict } from "@/lib/checkinTypes";
import {
  findDuplicateMealTypeMatch,
  type DuplicateMealMatch,
  type LoggedMeal,
  type MealDraft,
} from "@/lib/meals";

interface SubmissionFlowConfig {
  meals: MealDraft[];
  buildPayload: (mealDraftsOverride?: MealDraft[]) => BuildPayloadResult;
  onValidationError?: (message: string) => void;
  onConflict?: () => void;
  onSuccess: () => void;
}

interface UseCheckInSubmissionOptions {
  todayMeals: LoggedMeal[];
  onSubmitCheckIn: (payload: CheckInCreatePayload) => Promise<void>;
}

export function useCheckInSubmission({
  todayMeals,
  onSubmitCheckIn,
}: UseCheckInSubmissionOptions) {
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

  const activeFlowRef = useRef<SubmissionFlowConfig | null>(null);

  function clearFeedback() {
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  function resetDuplicateMealQueue() {
    setPendingMealMatch(null);
    setResolvedMealDrafts(null);
    setAcknowledgedDuplicateIds(new Set());
  }

  function cancelConflictModal() {
    setPendingConflicts([]);
    setPendingPayload(null);
  }

  async function sendPayload(
    payload: CheckInCreatePayload,
    flow: SubmissionFlowConfig,
  ) {
    setIsSubmitting(true);
    try {
      await onSubmitCheckIn(payload);
      setPendingConflicts([]);
      setPendingPayload(null);
      resetDuplicateMealQueue();
      flow.onSuccess();
      setSuccessMessage("Check-in saved.");
    } catch (error) {
      if (error instanceof CheckInConflictError) {
        flow.onConflict?.();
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

  async function buildAndSend(
    flow: SubmissionFlowConfig,
    mealDraftsOverride?: MealDraft[],
  ) {
    const built = flow.buildPayload(mealDraftsOverride);
    if (!built.ok) {
      if (flow.onValidationError) {
        flow.onValidationError(built.error);
      } else {
        setErrorMessage(built.error);
      }
      return;
    }
    await sendPayload(built.payload, flow);
  }

  async function submitFlow(flow: SubmissionFlowConfig) {
    activeFlowRef.current = flow;
    clearFeedback();
    cancelConflictModal();
    resetDuplicateMealQueue();

    const duplicateMatch = findDuplicateMealTypeMatch(todayMeals, flow.meals);
    if (duplicateMatch !== null) {
      setResolvedMealDrafts(flow.meals);
      setPendingMealMatch(duplicateMatch);
      return;
    }

    await buildAndSend(flow);
  }

  async function resolveDuplicateMeal(
    resolution: "add_to_existing" | "keep_separate",
  ) {
    const activeFlow = activeFlowRef.current;
    if (pendingMealMatch === null || activeFlow === null) {
      return;
    }

    const workingDrafts = resolvedMealDrafts ?? activeFlow.meals;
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
    await buildAndSend(activeFlow, nextDrafts);
  }

  async function confirmReplaceConflict() {
    const activeFlow = activeFlowRef.current;
    if (pendingPayload === null || activeFlow === null) {
      return;
    }
    setErrorMessage(null);
    await sendPayload(
      { ...pendingPayload, on_conflict: "replace" },
      activeFlow,
    );
  }

  return {
    isSubmitting,
    errorMessage,
    successMessage,
    pendingConflicts,
    pendingMealMatch,
    clearFeedback,
    submitFlow,
    resolveDuplicateMeal,
    cancelDuplicateMeal: resetDuplicateMealQueue,
    confirmReplaceConflict,
    cancelConflictModal,
  };
}
