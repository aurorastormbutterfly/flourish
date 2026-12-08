import { API_BASE_URL, ApiError, extractApiErrorMessage } from "./api";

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

export interface CheckInExtractionResponse {
  raw_text: string;
  episode_status: EpisodeStatus | null;
  pain_severity: number | null;
  episode_details: EpisodeDetails;
  sleep_hours: number | null;
  cycle_day: number | null;
  custom_fields: Record<string, unknown>;
  untracked_factors: UntrackedFactor[];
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

export interface FieldConflict {
  field: string;
  label: string;
  existing_value: unknown;
  incoming_value: unknown;
}

export class CheckInConflictError extends ApiError {
  readonly conflicts: FieldConflict[];

  constructor(message: string, conflicts: FieldConflict[]) {
    super(message, 409);
    this.name = "CheckInConflictError";
    this.conflicts = conflicts;
  }
}

export interface CheckInCreatePayload {
  recorded_at?: string;
  episode_status: EpisodeStatus | null;
  pain_severity: number | null;
  sleep_hours: number | null;
  cycle_day: number | null;
  episode_details: EpisodeDetails;
  custom_fields: Record<string, unknown>;
  raw_text?: string | null;
  source?: CheckInSource;
  on_conflict?: ConflictPolicy;
  meals_mode?: MealsMergeMode;
}

export interface CheckInRecord {
  id: string;
  recorded_at: string;
  episode_status: EpisodeStatus | null;
  pain_severity: number | null;
  sleep_hours: number | null;
  cycle_day: number | null;
  episode_details: EpisodeDetails;
  custom_fields: Record<string, unknown>;
  raw_text: string | null;
  source: string;
  created_at: string;
}

export interface CheckInListResponse {
  items: CheckInRecord[];
  suggested_cycle_day: number | null;
}

export async function fetchCheckIns(
  accessToken: string,
  signal?: AbortSignal,
): Promise<CheckInListResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/checkins`, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    signal,
  });

  if (!response.ok) {
    const message = await extractApiErrorMessage(
      response,
      `Unable to load check-ins (status ${response.status})`,
    );
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as CheckInListResponse;
}

export async function extractCheckInFromNote(
  accessToken: string,
  rawText: string,
): Promise<CheckInExtractionResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/checkins/extract`, {
    method: "POST",
    credentials: "include",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ raw_text: rawText }),
  });

  if (!response.ok) {
    const message = await extractApiErrorMessage(
      response,
      `Unable to extract check-in details (status ${response.status})`,
    );
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as CheckInExtractionResponse;
}

export async function createCheckIn(
  accessToken: string,
  payload: CheckInCreatePayload,
): Promise<CheckInRecord> {
  const response = await fetch(`${API_BASE_URL}/api/v1/checkins`, {
    method: "POST",
    credentials: "include",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });

  if (response.status === 409) {
    const conflictBody = (await response.json()) as {
      detail?: string;
      conflicts?: FieldConflict[];
    };
    throw new CheckInConflictError(
      conflictBody.detail ?? "Some fields already have values for today.",
      conflictBody.conflicts ?? [],
    );
  }

  if (!response.ok) {
    const message = await extractApiErrorMessage(
      response,
      `Unable to save check-in (status ${response.status})`,
    );
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as CheckInRecord;
}

export async function deleteCheckIn(
  accessToken: string,
  checkinId: string,
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/v1/checkins/${checkinId}`, {
    method: "DELETE",
    credentials: "include",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const message = await extractApiErrorMessage(
      response,
      `Unable to delete check-in (status ${response.status})`,
    );
    throw new ApiError(message, response.status);
  }
}

export function formatStatusLabel(checkin: CheckInRecord): string {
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

const VALUE_LABELS: Record<string, string> = {
  crystal_clear: "Crystal clear",
  headache: "Headache",
  migraine: "Migraine",
  work_day: "Work day",
  day_off: "Day off",
};

export function formatConflictValue(value: unknown): string {
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  if (typeof value === "string") {
    return VALUE_LABELS[value] ?? value;
  }
  if (typeof value === "number") {
    return String(value);
  }
  if (value && typeof value === "object") {
    return "saved details";
  }
  return String(value);
}
