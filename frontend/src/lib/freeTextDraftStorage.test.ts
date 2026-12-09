import { beforeEach, describe, expect, it } from "vitest";

import type { CheckInExtractionResponse } from "@/lib/checkinTypes";
import { createFreeTextCheckInReviewDraft } from "./freeTextCheckInReviewDraft";
import {
  clearFreeTextDraft,
  loadFreeTextDraft,
  saveFreeTextDraft,
} from "./freeTextDraftStorage";

describe("free-text draft sessionStorage helpers", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("saves and restores a note and review draft including extracted Set fields", () => {
    const extracted: CheckInExtractionResponse = {
      raw_text: "Migraine 7/10 with nausea, 6h sleep.",
      episode_status: "migraine",
      pain_severity: 7,
      episode_details: { nausea: true },
      sleep_hours: 6,
      cycle_day: null,
      custom_fields: {},
      untracked_factors: [],
    };
    const review = createFreeTextCheckInReviewDraft(extracted);

    saveFreeTextDraft(extracted.raw_text, review);
    const restored = loadFreeTextDraft();

    expect(restored?.noteText).toBe(extracted.raw_text);
    expect(
      restored?.pendingReviewDraft?.extractedEpisodeFlags.has("nausea"),
    ).toBe(true);
    expect(
      restored?.pendingReviewDraft?.extractedDailyKeys.has("sleepHours"),
    ).toBe(true);
  });

  it("removes stored data when both note and review draft are empty", () => {
    saveFreeTextDraft("Draft note", null);
    saveFreeTextDraft("   ", null);

    expect(loadFreeTextDraft()).toBeNull();
  });

  it("clears stored draft explicitly and ignores malformed JSON safely", () => {
    saveFreeTextDraft("Draft note", null);
    clearFreeTextDraft();
    expect(loadFreeTextDraft()).toBeNull();

    window.sessionStorage.setItem("flourish-free-text-draft", "{broken json");
    expect(loadFreeTextDraft()).toBeNull();
  });
});
