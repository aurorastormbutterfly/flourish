"use client";

import {
  DEFAULT_CONTEXT_FIELDS,
  DEFAULT_DAILY_SECTIONS,
  type DailySectionConfig,
} from "@/components/checkin/checkinConfig";
import { MealsSection } from "@/components/checkin/MealsSection";
import { ConfigField } from "@/components/form/ConfigField";
import { Button } from "@/components/form/FormFields";
import fieldStyles from "@/components/form/FormFields.module.scss";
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
  sections?: ReadonlyArray<DailySectionConfig>;
  activeGroup?: DailyLogGroupId;
  onChange: (patch: Partial<DailyLogDraft>) => void;
}

export function DailyLogSection({
  draft,
  todayMeals,
  sections = DEFAULT_DAILY_SECTIONS,
  activeGroup,
  onChange,
}: DailyLogSectionProps) {
  const visibleSections = activeGroup
    ? sections.filter((section) => section.id === activeGroup)
    : sections;
  const showMeals = !activeGroup || activeGroup === "meals";
  const showDayCycle = !activeGroup || activeGroup === "day_cycle";

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Daily log</legend>

      {visibleSections.map((section) => (
        <div key={section.id} className={styles.dailyGroup}>
          <span className={styles.groupTitle}>{section.title}</span>
          <div className={styles.fieldGrid}>
            {section.fields.map((field) => (
              <ConfigField
                key={field.key}
                config={field}
                draft={draft}
                onChange={onChange}
              />
            ))}
          </div>
        </div>
      ))}

      {showMeals && (
        <MealsSection
          meals={draft.meals}
          todayMeals={todayMeals}
          onChangeMeals={(meals) => onChange({ meals })}
        />
      )}

      {showDayCycle && (
        <div className={styles.dailyGroup}>
          <span className={styles.groupTitle}>Day &amp; cycle</span>
          <div className={styles.fieldGrid}>
            {DEFAULT_CONTEXT_FIELDS.map((field) => (
              <ConfigField
                key={field.key}
                config={field}
                draft={draft}
                onChange={onChange}
              />
            ))}
            <div className={`${fieldStyles.field} ${fieldStyles.fullWidth}`}>
              <label htmlFor="cycle-day-input" className={fieldStyles.label}>
                Cycle day
              </label>
              <div className={styles.cycleRow}>
                <input
                  id="cycle-day-input"
                  type="number"
                  min={1}
                  max={40}
                  step={1}
                  className={`${fieldStyles.input} ${styles.cycleInput}`}
                  value={draft.cycleDay}
                  onChange={(event) =>
                    onChange({ cycleDay: event.target.value })
                  }
                />
                <Button
                  variant="secondary"
                  onClick={() => onChange({ cycleDay: "1" })}
                >
                  Started period (Day 1)
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </fieldset>
  );
}
