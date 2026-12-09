"use client";

import { useState } from "react";

import type { CheckInRecord, MedicationEntry } from "@/lib/checkinTypes";
import styles from "./CheckInHistory.module.scss";

type HistoryFilter = "today" | "week" | "month" | "all";

const HISTORY_FILTERS: ReadonlyArray<{ id: HistoryFilter; label: string }> = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "all", label: "All" },
];

function isSameCalendarDay(first: Date, second: Date): boolean {
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  );
}

function matchesHistoryFilter(
  isoString: string,
  filter: HistoryFilter,
  now: Date,
): boolean {
  if (filter === "all") {
    return true;
  }
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  if (filter === "today") {
    return isSameCalendarDay(parsed, now);
  }
  const diffDays = (now.getTime() - parsed.getTime()) / (1000 * 60 * 60 * 24);
  if (filter === "week") {
    return diffDays <= 7;
  }
  return diffDays <= 31;
}

interface CheckInHistoryProps {
  items: CheckInRecord[];
  isLoading: boolean;
  onDelete: (checkinId: string) => Promise<void>;
  heading?: string;
  emptyMessage?: string;
  showFilters?: boolean;
}

interface LoggedMeal {
  type?: string;
  time?: string;
  food?: string;
}

function formatStatusLabel(checkin: CheckInRecord): string {
  if (checkin.episode_status === null) {
    return "Daily log";
  }
  if (checkin.episode_status === "crystal_clear") {
    return "Crystal clear";
  }
  if (checkin.episode_status === "headache") {
    const intensity = checkin.episode_details.intensity;
    return intensity ? `Headache (${intensity})` : "Headache";
  }
  if (checkin.pain_severity !== null) {
    return `Migraine (${checkin.pain_severity}/10)`;
  }
  return "Migraine";
}

function formatDateTime(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

function formatMedicationSummary(medication: MedicationEntry): string {
  const parts = [medication.name ?? medication.category];
  if (medication.dose) {
    parts.push(medication.dose);
  }
  if (medication.responsive === true) {
    parts.push("helped");
  } else if (medication.responsive === false) {
    parts.push("did not help");
  }
  return parts.join(" ");
}

function buildMetricsList(checkin: CheckInRecord): string[] {
  const fields = checkin.custom_fields;
  const metrics: string[] = [];

  if (checkin.sleep_hours !== null) {
    metrics.push(`Sleep: ${checkin.sleep_hours}h`);
  }
  if (typeof fields.bedtime === "string") {
    metrics.push(`Bedtime: ${fields.bedtime}`);
  }
  if (typeof fields.sleep_quality === "string") {
    metrics.push(`Quality: ${fields.sleep_quality}`);
  }
  if (fields.woke_in_night === true) {
    const count =
      typeof fields.night_wakeups === "number"
        ? ` (${fields.night_wakeups}x)`
        : "";
    metrics.push(`Woke in night${count}`);
  }
  if (checkin.cycle_day !== null) {
    metrics.push(`Cycle day: ${checkin.cycle_day}`);
  }
  if (typeof fields.water_litres === "number") {
    metrics.push(`Water: ${fields.water_litres}L`);
  }
  if (typeof fields.exercise_aerobic_mins === "number") {
    metrics.push(`Aerobic: ${fields.exercise_aerobic_mins}m`);
  }
  if (typeof fields.exercise_anaerobic_mins === "number") {
    metrics.push(`Anaerobic: ${fields.exercise_anaerobic_mins}m`);
  }
  if (typeof fields.exercise_intensity === "string") {
    metrics.push(`Intensity: ${fields.exercise_intensity}`);
  }
  if (typeof fields.day_type === "string") {
    metrics.push(fields.day_type === "work_day" ? "Work day" : "Day off");
  }
  if (typeof fields.stress_level === "string") {
    metrics.push(`Stress: ${fields.stress_level}`);
  }
  if (typeof fields.meals_count === "number") {
    metrics.push(`Meals logged: ${fields.meals_count}`);
  }
  return metrics;
}

function formatMealsSummary(customFields: Record<string, unknown>): string | null {
  if (typeof customFields.meals === "string") {
    return customFields.meals;
  }
  if (!Array.isArray(customFields.meals) || customFields.meals.length === 0) {
    return null;
  }
  const formatted = (customFields.meals as LoggedMeal[])
    .filter((meal) => typeof meal.food === "string" && meal.food.trim())
    .map((meal) => {
      const prefix = meal.time ? `${meal.type ?? "meal"} (${meal.time})` : (meal.type ?? "meal");
      return `${prefix}: ${meal.food}`;
    });
  return formatted.length > 0 ? formatted.join(" | ") : null;
}

function buildSymptomSummary(checkin: CheckInRecord): string[] {
  const details = checkin.episode_details;
  const tags: string[] = [];
  if (details.with_aura) {
    tags.push("With aura");
  }
  if (details.nausea) {
    tags.push("Nausea");
  }
  if (details.vomiting) {
    tags.push("Vomiting");
  }
  if (details.duration_hours !== undefined) {
    tags.push(`Duration: ${details.duration_hours}h`);
  }
  if (
    details.duration_pre_meds_hours !== undefined ||
    details.duration_post_meds_hours !== undefined
  ) {
    const pre = details.duration_pre_meds_hours ?? 0;
    const post = details.duration_post_meds_hours ?? 0;
    tags.push(`Duration: ${pre}h pre-meds, ${post}h post-meds`);
  }
  if (details.other_symptoms) {
    for (const [key, value] of Object.entries(details.other_symptoms)) {
      tags.push(`${key}: ${value}`);
    }
  }
  return tags;
}

export function CheckInHistory({
  items,
  isLoading,
  onDelete,
  heading = "Recent check-ins",
  emptyMessage = "No check-ins logged yet. Use the form above to record your first entry.",
  showFilters = false,
}: CheckInHistoryProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<HistoryFilter>("all");

  async function handleDelete(checkinId: string) {
    setDeletingId(checkinId);
    try {
      await onDelete(checkinId);
    } finally {
      setDeletingId(null);
    }
  }

  const now = new Date();
  const visibleItems = showFilters
    ? items.filter((item) =>
        matchesHistoryFilter(item.recorded_at, activeFilter, now),
      )
    : items;

  return (
    <section className={styles.section} aria-labelledby="history-heading">
      <div className={styles.headerRow}>
        <h2 id="history-heading" className={styles.heading}>
          {heading}
        </h2>

        {showFilters && (
          <div
            className={styles.filterGroup}
            role="group"
            aria-label="Filter check-in history"
          >
            {HISTORY_FILTERS.map((filterOption) => {
              const isSelected = activeFilter === filterOption.id;
              return (
                <button
                  key={filterOption.id}
                  type="button"
                  aria-pressed={isSelected}
                  className={`${styles.filterButton} ${isSelected ? styles.filterButtonActive : ""}`}
                  onClick={() => setActiveFilter(filterOption.id)}
                >
                  {filterOption.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {isLoading ? (
        <p className={styles.empty} role="status">
          Loading your check-ins...
        </p>
      ) : visibleItems.length === 0 ? (
        <p className={styles.empty}>
          {showFilters && items.length > 0
            ? "No check-ins in this time range."
            : emptyMessage}
        </p>
      ) : (
        <ul className={styles.list}>
          {visibleItems.map((checkin) => {
            const statusLabel = formatStatusLabel(checkin);
            const badgeClass =
              checkin.episode_status === null
                ? styles.badgeNeutral
                : checkin.episode_status === "crystal_clear"
                  ? styles.badgeClear
                  : checkin.episode_status === "headache"
                    ? styles.badgeHeadache
                    : styles.badgeMigraine;
            const metrics = buildMetricsList(checkin);
            const symptoms = buildSymptomSummary(checkin);
            const medications = checkin.episode_details.medications ?? [];
            const mealsSummary = formatMealsSummary(checkin.custom_fields);
            const formattedDate = formatDateTime(checkin.recorded_at);

            return (
              <li key={checkin.id} className={styles.item}>
                <div className={styles.itemHeader}>
                  <div className={styles.badgeGroup}>
                    <span className={`${styles.badge} ${badgeClass}`}>
                      {statusLabel}
                    </span>
                    <time
                      dateTime={checkin.recorded_at}
                      className={styles.timestamp}
                    >
                      {formattedDate}
                    </time>
                  </div>

                  <button
                    type="button"
                    className={styles.deleteButton}
                    aria-label={`Delete ${statusLabel} check-in from ${formattedDate}`}
                    disabled={deletingId === checkin.id}
                    onClick={() => void handleDelete(checkin.id)}
                  >
                    {deletingId === checkin.id ? "Deleting..." : "Delete"}
                  </button>
                </div>

                {symptoms.length > 0 && (
                  <p className={styles.detailText}>{symptoms.join(" | ")}</p>
                )}

                {medications.length > 0 && (
                  <p className={styles.detailText}>
                    Meds: {medications.map(formatMedicationSummary).join(", ")}
                  </p>
                )}

                {metrics.length > 0 && (
                  <ul className={styles.metaList}>
                    {metrics.map((metric) => (
                      <li key={metric}>{metric}</li>
                    ))}
                  </ul>
                )}

                {mealsSummary && (
                  <p className={styles.detailText}>Meals: {mealsSummary}</p>
                )}

                {checkin.raw_text && (
                  <p className={styles.detailText}>Note: {checkin.raw_text}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
