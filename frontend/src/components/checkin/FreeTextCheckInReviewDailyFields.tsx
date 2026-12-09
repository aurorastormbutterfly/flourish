"use client";

import {
  BedtimeField,
  CycleDayField,
  DayTypeField,
  ExerciseDurationField,
  ExerciseIntensityField,
  NightWakeupsField,
  SleepHoursField,
  SleepQualityField,
  StressLevelField,
  WaterLitresField,
  WokeInNightField,
} from "@/components/checkin/fields";
import type { DailyLogDraft } from "@/lib/checkinDraft";

interface FreeTextCheckInReviewDailyFieldsProps {
  daily: DailyLogDraft;
  extractedKeys: ReadonlySet<string>;
  hasCycleDay: boolean;
  onChange: (patch: Partial<DailyLogDraft>) => void;
}

export function FreeTextCheckInReviewDailyFields({
  daily,
  extractedKeys,
  hasCycleDay,
  onChange,
}: FreeTextCheckInReviewDailyFieldsProps) {
  const hasField = (key: keyof DailyLogDraft) => extractedKeys.has(key);

  return (
    <>
      {hasField("sleepHours") && (
        <SleepHoursField
          idPrefix="review-"
          value={daily.sleepHours}
          onChange={(sleepHours) => onChange({ sleepHours })}
        />
      )}
      {hasField("bedtime") && (
        <BedtimeField
          idPrefix="review-"
          value={daily.bedtime}
          onChange={(bedtime) => onChange({ bedtime })}
        />
      )}
      {hasField("sleepQuality") && (
        <SleepQualityField
          idPrefix="review-"
          value={daily.sleepQuality}
          onChange={(sleepQuality) => onChange({ sleepQuality })}
        />
      )}
      {hasField("wokeInNight") && (
        <WokeInNightField
          checked={daily.wokeInNight}
          onChange={(wokeInNight) => onChange({ wokeInNight })}
        />
      )}
      {hasField("nightWakeups") && daily.wokeInNight && (
        <NightWakeupsField
          idPrefix="review-"
          value={daily.nightWakeups}
          onChange={(nightWakeups) => onChange({ nightWakeups })}
        />
      )}
      {hasField("waterLitres") && (
        <WaterLitresField
          idPrefix="review-"
          value={daily.waterLitres}
          onChange={(waterLitres) => onChange({ waterLitres })}
        />
      )}
      {hasField("aerobicMins") && (
        <ExerciseDurationField
          label="Aerobic / cardio (mins)"
          value={daily.aerobicMins}
          onChange={(aerobicMins) => onChange({ aerobicMins })}
        />
      )}
      {hasField("anaerobicMins") && (
        <ExerciseDurationField
          label="Anaerobic / strength & stretching (mins)"
          value={daily.anaerobicMins}
          onChange={(anaerobicMins) => onChange({ anaerobicMins })}
        />
      )}
      {hasField("exerciseIntensity") && (
        <ExerciseIntensityField
          idPrefix="review-"
          value={daily.exerciseIntensity}
          onChange={(exerciseIntensity) => onChange({ exerciseIntensity })}
        />
      )}
      {hasField("dayType") && (
        <DayTypeField
          idPrefix="review-"
          value={daily.dayType}
          onChange={(dayType) => onChange({ dayType })}
        />
      )}
      {hasField("stressLevel") && (
        <StressLevelField
          idPrefix="review-"
          value={daily.stressLevel}
          onChange={(stressLevel) => onChange({ stressLevel })}
        />
      )}
      {hasCycleDay && (
        <CycleDayField
          value={daily.cycleDay}
          onChange={(cycleDay) => onChange({ cycleDay })}
        />
      )}
    </>
  );
}
