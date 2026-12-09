import { describe, expect, it } from "vitest";

import {
  buildCheckInPayload,
  createInitialDailyLogDraft,
  createInitialEpisodeDraft,
} from "./checkinDraft";

describe("buildCheckInPayload", () => {
  it("returns a validation error when neither episode nor daily metrics are set", () => {
    const result = buildCheckInPayload(
      createInitialEpisodeDraft(),
      createInitialDailyLogDraft(null),
      [],
    );

    expect(result).toEqual({
      ok: false,
      error: "Enter at least one detail before saving your check-in.",
    });
  });

  it("rejects out-of-range cycle days", () => {
    const dailyLog = { ...createInitialDailyLogDraft(null), cycleDay: "45" };
    const result = buildCheckInPayload(
      createInitialEpisodeDraft(),
      dailyLog,
      [],
    );

    expect(result).toEqual({
      ok: false,
      error: "Cycle day must be a whole number between 1 and 40.",
    });
  });

  it("omits exercise custom fields when didExercise is false", () => {
    const dailyLog = {
      ...createInitialDailyLogDraft(null),
      sleepHours: "7",
      didExercise: false,
      aerobicMins: "45",
      exerciseIntensity: "moderate" as const,
    };

    const result = buildCheckInPayload(
      createInitialEpisodeDraft(),
      dailyLog,
      [],
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.payload.sleep_hours).toBe(7);
      expect(result.payload.custom_fields).toEqual({});
    }
  });

  it("includes free_text source, raw_text, and silent untracked_factors when extracted from a note", () => {
    const result = buildCheckInPayload(
      createInitialEpisodeDraft(),
      createInitialDailyLogDraft(null),
      [],
      undefined,
      {
        rawText: "  Had 3 coffees before noon.  ",
        untrackedFactors: [
          {
            name: "caffeine_cups",
            value: "3",
            reason: "Mentioned 3 coffees",
          },
        ],
      },
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.payload.source).toBe("free_text");
      expect(result.payload.raw_text).toBe("Had 3 coffees before noon.");
      expect(result.payload.custom_fields).toEqual({
        untracked_factors: [
          {
            name: "caffeine_cups",
            value: "3",
            reason: "Mentioned 3 coffees",
          },
        ],
      });
    }
  });
});

