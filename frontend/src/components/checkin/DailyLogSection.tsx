"use client";

import { DayCycleSection } from "@/components/checkin/DayCycleSection";
import { MealsSection } from "@/components/checkin/MealsSection";
import { MovementHydrationSection } from "@/components/checkin/MovementHydrationSection";
import { SleepSection } from "@/components/checkin/SleepSection";
import type { DailyLogDraft } from "@/lib/checkinDraft";
import type { LoggedMeal } from "@/lib/meals";
import styles from "../CheckInForm.module.scss";

export type DailyLogGroupId =
  | "sleep"
  | "movement_hydration"
  | "meals"
  | "day_cycle";

interface DailyLogSectionProps {
  draft: DailyLogDraft;
  todayMeals: LoggedMeal[];
  activeGroup?: DailyLogGroupId;
  onChange: (patch: Partial<DailyLogDraft>) => void;
}

export function DailyLogSection({
  draft,
  todayMeals,
  activeGroup,
  onChange,
}: DailyLogSectionProps) {
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Daily log</legend>

      {(!activeGroup || activeGroup === "sleep") && (
        <SleepSection draft={draft} onChange={onChange} />
      )}

      {(!activeGroup || activeGroup === "movement_hydration") && (
        <MovementHydrationSection draft={draft} onChange={onChange} />
      )}

      {(!activeGroup || activeGroup === "meals") && (
        <MealsSection
          meals={draft.meals}
          todayMeals={todayMeals}
          onChangeMeals={(meals) => onChange({ meals })}
        />
      )}

      {(!activeGroup || activeGroup === "day_cycle") && (
        <DayCycleSection draft={draft} onChange={onChange} />
      )}
    </fieldset>
  );
}
