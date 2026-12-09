import { ApiError, authenticatedFetch, extractApiErrorMessage } from "./api";
import type {
  CheckInCreatePayload,
  CheckInExtractionResponse,
  CheckInListResponse,
  CheckInRecord,
  FieldConflict,
} from "./checkinTypes";

export class CheckInConflictError extends ApiError {
  readonly conflicts: FieldConflict[];

  constructor(message: string, conflicts: FieldConflict[]) {
    super(message, 409);
    this.name = "CheckInConflictError";
    this.conflicts = conflicts;
  }
}

async function ensureOk(
  response: Response,
  fallbackMessage: string,
): Promise<void> {
  if (response.ok) {
    return;
  }
  const message = await extractApiErrorMessage(response, fallbackMessage);
  throw new ApiError(message, response.status);
}

export async function fetchCheckIns(
  accessToken: string,
  signal?: AbortSignal,
): Promise<CheckInListResponse> {
  const response = await authenticatedFetch("/api/v1/checkins", {
    method: "GET",
    accessToken,
    signal,
  });
  await ensureOk(
    response,
    `Unable to load check-ins (status ${response.status})`,
  );
  return (await response.json()) as CheckInListResponse;
}

export async function extractCheckInFromNote(
  accessToken: string,
  rawText: string,
): Promise<CheckInExtractionResponse> {
  const response = await authenticatedFetch("/api/v1/checkins/extract", {
    method: "POST",
    accessToken,
    body: { raw_text: rawText },
  });
  await ensureOk(
    response,
    `Unable to extract check-in details (status ${response.status})`,
  );
  return (await response.json()) as CheckInExtractionResponse;
}

export async function createCheckIn(
  accessToken: string,
  payload: CheckInCreatePayload,
): Promise<CheckInRecord> {
  const response = await authenticatedFetch("/api/v1/checkins", {
    method: "POST",
    accessToken,
    body: payload,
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

  await ensureOk(
    response,
    `Unable to save check-in (status ${response.status})`,
  );
  return (await response.json()) as CheckInRecord;
}

export async function deleteCheckIn(
  accessToken: string,
  checkinId: string,
): Promise<void> {
  const response = await authenticatedFetch(`/api/v1/checkins/${checkinId}`, {
    method: "DELETE",
    accessToken,
  });
  await ensureOk(
    response,
    `Unable to delete check-in (status ${response.status})`,
  );
}
