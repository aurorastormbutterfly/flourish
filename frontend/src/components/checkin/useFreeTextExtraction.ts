import { useState } from "react";

import { ApiError } from "@/lib/api";
import type { CheckInExtractionResponse } from "@/lib/checkinTypes";
import {
  createFreeTextCheckInReviewDraft,
  type FreeTextCheckInReviewDraft,
} from "@/lib/freeTextCheckInReviewDraft";

interface UseFreeTextExtractionOptions {
  onExtractNote?: (rawText: string) => Promise<CheckInExtractionResponse>;
  onBeforeExtract?: () => void;
}

export function useFreeTextExtraction({
  onExtractNote,
  onBeforeExtract,
}: UseFreeTextExtractionOptions) {
  const [noteText, setNoteText] = useState("");
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractionError, setExtractionError] = useState<string | null>(null);
  const [pendingReviewDraft, setPendingReviewDraft] =
    useState<FreeTextCheckInReviewDraft | null>(null);
  const [reviewValidationError, setReviewValidationError] = useState<
    string | null
  >(null);

  function handleNoteChange(nextNote: string) {
    setNoteText(nextNote);
    setExtractionError(null);
  }

  async function extractNote() {
    if (!onExtractNote || !noteText.trim()) {
      return;
    }

    setIsExtracting(true);
    setExtractionError(null);
    setReviewValidationError(null);
    onBeforeExtract?.();

    try {
      const extracted = await onExtractNote(noteText.trim());
      setPendingReviewDraft(createFreeTextCheckInReviewDraft(extracted));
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

  function dismissReview() {
    setPendingReviewDraft(null);
    setReviewValidationError(null);
  }

  function clearAfterSave() {
    setPendingReviewDraft(null);
    setReviewValidationError(null);
    setNoteText("");
    setExtractionError(null);
  }

  return {
    noteText,
    isExtracting,
    extractionError,
    pendingReviewDraft,
    reviewValidationError,
    setPendingReviewDraft,
    setReviewValidationError,
    handleNoteChange,
    extractNote,
    dismissReview,
    clearAfterSave,
  };
}
