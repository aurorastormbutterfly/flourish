"use client";

import { CycleDayField } from "@/components/checkin/fields/CycleDayField";
import { DayTypeField } from "@/components/checkin/fields/DayTypeField";
import { StressLevelField } from "@/components/checkin/fields/StressLevelField";
import type { DailyLogDraft } from "@/lib/checkinDraft";
import styles from "../CheckInForm.module.scss";

interface DayCycleSectionProps {
  draft: DailyLogDraft;
  onChange: (patch: Partial<DailyLogDraft>) => void;
}

export function DayCycleSection({ draft, onChange }: DayCycleSectionProps) {
  return (
    <div className={styles.dailyGroup}>
      <span className={styles.groupTitle}>Day &amp; cycle</span>
      <div className={styles.fieldGrid}>
        <DayTypeField
          value={draft.dayType}
          onChange={(dayType) => onChange({ dayType })}
        />
        <StressLevelField
          value={draft.stressLevel}
          onChange={(stressLevel) => onChange({ stressLevel })}
        />
        <CycleDayField
          value={draft.cycleDay}
          onChange={(cycleDay) => onChange({ cycleDay })}
          showResetButton
        />
      </div>
    </div>
  );
}
