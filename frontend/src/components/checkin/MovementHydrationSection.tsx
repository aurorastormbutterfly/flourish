"use client";

import { DidExerciseField } from "@/components/checkin/fields/DidExerciseField";
import { ExerciseDurationField } from "@/components/checkin/fields/ExerciseDurationField";
import { ExerciseIntensityField } from "@/components/checkin/fields/ExerciseIntensityField";
import { WaterLitresField } from "@/components/checkin/fields/WaterLitresField";
import type { DailyLogDraft } from "@/lib/checkinDraft";
import styles from "../CheckInForm.module.scss";

interface MovementHydrationSectionProps {
  draft: DailyLogDraft;
  onChange: (patch: Partial<DailyLogDraft>) => void;
}

export function MovementHydrationSection({
  draft,
  onChange,
}: MovementHydrationSectionProps) {
  return (
    <div className={styles.dailyGroup}>
      <span className={styles.groupTitle}>Movement &amp; hydration</span>
      <div className={styles.fieldGrid}>
        <WaterLitresField
          value={draft.waterLitres}
          onChange={(waterLitres) => onChange({ waterLitres })}
        />
        <DidExerciseField
          checked={draft.didExercise}
          onChange={(didExercise) => onChange({ didExercise })}
        />
        {draft.didExercise && (
          <>
            <ExerciseDurationField
              label="Aerobic / cardio (mins)"
              value={draft.aerobicMins}
              onChange={(aerobicMins) => onChange({ aerobicMins })}
            />
            <ExerciseDurationField
              label="Anaerobic / strength & stretching (mins)"
              value={draft.anaerobicMins}
              onChange={(anaerobicMins) => onChange({ anaerobicMins })}
            />
            <ExerciseIntensityField
              value={draft.exerciseIntensity}
              onChange={(exerciseIntensity) => onChange({ exerciseIntensity })}
            />
          </>
        )}
      </div>
    </div>
  );
}
