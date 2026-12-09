export type EpisodeStatus = "crystal_clear" | "headache" | "migraine";
export type HeadacheIntensity = "light" | "medium" | "severe";
export type MedicationCategory = "painkiller" | "triptan";
export type ConflictPolicy = "ask" | "replace";
export type MealsMergeMode = "append" | "replace";
export type CheckInSource = "manual" | "free_text";

export interface UntrackedFactor {
  name: string;
  value: string;
  reason: string | null;
}

export interface MedicationEntry {
  category: MedicationCategory;
  name: string | null;
  dose: string | null;
  responsive: boolean | null;
}

export interface EpisodeDetails {
  intensity?: HeadacheIntensity;
  with_aura?: boolean;
  nausea?: boolean;
  vomiting?: boolean;
  medication_taken?: boolean;
  medications?: MedicationEntry[];
  duration_hours?: number;
  duration_pre_meds_hours?: number;
  duration_post_meds_hours?: number;
  other_symptoms?: Record<string, string>;
}

export interface CheckInFields {
  episode_status: EpisodeStatus | null;
  pain_severity: number | null;
  sleep_hours: number | null;
  cycle_day: number | null;
  episode_details: EpisodeDetails;
  custom_fields: Record<string, unknown>;
}

export interface CheckInExtractionResponse extends CheckInFields {
  raw_text: string;
  untracked_factors: UntrackedFactor[];
}

export interface CheckInCreatePayload extends CheckInFields {
  recorded_at?: string;
  raw_text?: string | null;
  source?: CheckInSource;
  on_conflict?: ConflictPolicy;
  meals_mode?: MealsMergeMode;
}

export interface CheckInRecord extends CheckInFields {
  id: string;
  recorded_at: string;
  raw_text: string | null;
  source: string;
  created_at: string;
}

export interface CheckInListResponse {
  items: CheckInRecord[];
  suggested_cycle_day: number | null;
}

export interface FieldConflict {
  field: string;
  existing_value: unknown;
  incoming_value: unknown;
}
