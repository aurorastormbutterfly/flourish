"use client";

import { BedtimeField } from "@/components/checkin/fields/BedtimeField";
import { CycleDayField } from "@/components/checkin/fields/CycleDayField";
import { DayTypeField } from "@/components/checkin/fields/DayTypeField";
import { ExerciseDurationField } from "@/components/checkin/fields/ExerciseDurationField";
import { ExerciseIntensityField } from "@/components/checkin/fields/ExerciseIntensityField";
import { NightWakeupsField } from "@/components/checkin/fields/NightWakeupsField";
import { SleepHoursField } from "@/components/checkin/fields/SleepHoursField";
import { SleepQualityField } from "@/components/checkin/fields/SleepQualityField";
import { StressLevelField } from "@/components/checkin/fields/StressLevelField";
import { WaterLitresField } from "@/components/checkin/fields/WaterLitresField";
import { WokeInNightField } from "@/components/checkin/fields/WokeInNightField";
import type { DailyLogDraft } from "@/lib/checkinDraft";

interface FreeTextUpdateReviewDailyFieldsProps {
  daily: DailyLogDraft;
  extractedKeys: ReadonlySet<string>;
  hasCycleDay: boolean;
  onChange: (patch: Partial<DailyLogDraft>) => void;
}

export function FreeTextUpdateReviewDailyFields({
  daily,
  extractedKeys,
  hasCycleDay,
  onChange,
}: FreeTextUpdateReviewDailyFieldsProps) {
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
