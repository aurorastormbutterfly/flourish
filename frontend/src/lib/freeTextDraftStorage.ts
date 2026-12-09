import type { MigraineFlagKey } from "@/components/checkin/checkinOptions";
import type { FreeTextCheckInReviewDraft } from "@/lib/freeTextCheckInReviewDraft";

const FREE_TEXT_DRAFT_STORAGE_KEY = "flourish-free-text-draft";

export interface StoredFreeTextDraft {
  noteText: string;
  pendingReviewDraft: FreeTextCheckInReviewDraft | null;
}

interface SerialisedReviewDraft
  extends Omit<
    FreeTextCheckInReviewDraft,
    "extractedEpisodeFlags" | "extractedDailyKeys"
  > {
  extractedEpisodeFlags: MigraineFlagKey[];
  extractedDailyKeys: string[];
}

interface SerialisedFreeTextDraft {
  noteText: string;
  pendingReviewDraft: SerialisedReviewDraft | null;
}

function getSessionStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function clearFreeTextDraft(): void {
  try {
    getSessionStorage()?.removeItem(FREE_TEXT_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
}

export function saveFreeTextDraft(
  noteText: string,
  pendingReviewDraft: FreeTextCheckInReviewDraft | null,
): void {
  if (!noteText.trim() && pendingReviewDraft === null) {
    clearFreeTextDraft();
    return;
  }

  const storage = getSessionStorage();
  if (storage === null) {
    return;
  }

  const serialised: SerialisedFreeTextDraft = {
    noteText,
    pendingReviewDraft: pendingReviewDraft
      ? {
          ...pendingReviewDraft,
          extractedEpisodeFlags: Array.from(
            pendingReviewDraft.extractedEpisodeFlags,
          ),
          extractedDailyKeys: Array.from(pendingReviewDraft.extractedDailyKeys),
        }
      : null,
  };

  try {
    storage.setItem(FREE_TEXT_DRAFT_STORAGE_KEY, JSON.stringify(serialised));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function loadFreeTextDraft(): StoredFreeTextDraft | null {
  const storage = getSessionStorage();
  if (storage === null) {
    return null;
  }

  try {
    const raw = storage.getItem(FREE_TEXT_DRAFT_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<SerialisedFreeTextDraft>;
    if (typeof parsed.noteText !== "string") {
      return null;
    }

    const review = parsed.pendingReviewDraft;
    if (review === null || review === undefined) {
      return { noteText: parsed.noteText, pendingReviewDraft: null };
    }

    return {
      noteText: parsed.noteText,
      pendingReviewDraft: {
        ...review,
        extractedEpisodeFlags: new Set(review.extractedEpisodeFlags ?? []),
        extractedDailyKeys: new Set(review.extractedDailyKeys ?? []),
      },
    };
  } catch {
    return null;
  }
}
