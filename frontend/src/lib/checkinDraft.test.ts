import { describe, expect, it } from "vitest";

import type { CheckInExtractionResponse } from "@/lib/checkins";
import {
  buildCheckInPayload,
  buildExtractionReviewPayload,
  createExtractionReviewDraft,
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

describe("createExtractionReviewDraft", () => {
  it("tracks only the extracted fields so the review modal hides unextracted noise", () => {
    const extracted: CheckInExtractionResponse = {
      raw_text: "Migraine 8/10 with nausea, 5h poor sleep, 30m run, porridge.",
      episode_status: "migraine",
      pain_severity: 8,
      episode_details: {
        nausea: true,
        medication_taken: true,
        medications: [
          {
            category: "triptan",
            name: "Sumatriptan",
            dose: "50mg",
            responsive: true,
          },
        ],
        duration_pre_meds_hours: 1.5,
        duration_post_meds_hours: 2,
        other_symptoms: { light_sensitivity: "severe" },
      },
      sleep_hours: 5,
      cycle_day: null,
      custom_fields: {
        sleep_quality: "poor",
        water_litres: 1.5,
        exercise_aerobic_mins: 30,
        exercise_intensity: "moderate",
        meals: [{ type: "breakfast", time: "08:30", description: "Porridge" }],
        stress_level: "high",
      },
      untracked_factors: [
        { name: "caffeine_cups", value: "3", reason: "Mentioned 3 coffees" },
      ],
    };

    const review = createExtractionReviewDraft(extracted);

    expect(review.hasEpisode).toBe(true);
    expect(review.painSeverityInput).toBe("8");
    expect(review.extractedEpisodeFlags.has("nausea")).toBe(true);
    expect(review.extractedEpisodeFlags.has("withAura")).toBe(false);
    expect(review.extractedEpisodeFlags.has("vomiting")).toBe(false);

    expect(review.extractedDailyKeys.has("sleepHours")).toBe(true);
    expect(review.extractedDailyKeys.has("sleepQuality")).toBe(true);
    expect(review.extractedDailyKeys.has("waterLitres")).toBe(true);
    expect(review.extractedDailyKeys.has("aerobicMins")).toBe(true);
    expect(review.extractedDailyKeys.has("exerciseIntensity")).toBe(true);
    expect(review.extractedDailyKeys.has("stressLevel")).toBe(true);
    expect(review.extractedDailyKeys.has("bedtime")).toBe(false);
    expect(review.extractedDailyKeys.has("dayType")).toBe(false);
    expect(review.hasCycleDay).toBe(false);
    expect(review.hasMeals).toBe(true);

    expect(review.episode.medications[0]).toMatchObject({
      category: "triptan",
      name: "Sumatriptan",
      dose: "50mg",
      responsive: "yes",
    });
    expect(review.dailyLog.didExercise).toBe(true);
    expect(review.dailyLog.meals[0]).toMatchObject({
      type: "breakfast",
      time: "08:30",
      food: "Porridge",
    });

    const built = buildExtractionReviewPayload(review, []);
    expect(built.ok).toBe(true);
    if (built.ok) {
      expect(built.payload.source).toBe("free_text");
      expect(built.payload.pain_severity).toBe(8);
      expect(built.payload.custom_fields.untracked_factors).toEqual(
        extracted.untracked_factors,
      );
    }
  });

  it("keeps pain_severity null when not extracted or cleared during review", () => {
    const extracted: CheckInExtractionResponse = {
      raw_text: "Mild migraine today.",
      episode_status: "migraine",
      pain_severity: null,
      episode_details: {},
      sleep_hours: null,
      cycle_day: null,
      custom_fields: {},
      untracked_factors: [],
    };

    const review = createExtractionReviewDraft(extracted);
    const built = buildExtractionReviewPayload(review, []);

    expect(built.ok).toBe(true);
    if (built.ok) {
      expect(built.payload.episode_status).toBe("migraine");
      expect(built.payload.pain_severity).toBeNull();
    }
  });
});

