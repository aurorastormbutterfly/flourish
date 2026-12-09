"use client";

import {
  BedtimeField,
  NightWakeupsField,
  SleepHoursField,
  SleepQualityField,
  WokeInNightField,
} from "@/components/checkin/fields";
import type { DailyLogDraft } from "@/lib/checkinDraft";
import styles from "../CheckInForm.module.scss";

interface SleepSectionProps {
  draft: DailyLogDraft;
  onChange: (patch: Partial<DailyLogDraft>) => void;
}

export function SleepSection({ draft, onChange }: SleepSectionProps) {
  return (
    <div className={styles.dailyGroup}>
      <span className={styles.groupTitle}>Sleep</span>
      <div className={styles.fieldGrid}>
        <SleepHoursField
          value={draft.sleepHours}
          onChange={(sleepHours) => onChange({ sleepHours })}
        />
        <BedtimeField
          value={draft.bedtime}
          onChange={(bedtime) => onChange({ bedtime })}
        />
        <SleepQualityField
          value={draft.sleepQuality}
          onChange={(sleepQuality) => onChange({ sleepQuality })}
        />
        <WokeInNightField
          checked={draft.wokeInNight}
          onChange={(wokeInNight) => onChange({ wokeInNight })}
        />
        {draft.wokeInNight && (
          <NightWakeupsField
            value={draft.nightWakeups}
            onChange={(nightWakeups) => onChange({ nightWakeups })}
          />
        )}
      </div>
    </div>
  );
}
