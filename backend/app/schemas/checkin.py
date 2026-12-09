from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

EpisodeStatus = Literal["crystal_clear", "headache", "migraine"]
HeadacheIntensity = Literal["light", "medium", "severe"]
MedicationCategory = Literal["painkiller", "triptan"]
ConflictPolicy = Literal["ask", "replace"]
MealsMergeMode = Literal["append", "replace"]
CheckInSource = Literal["manual", "free_text"]

MAX_CYCLE_DAY = 40
MAX_DURATION_HOURS = 168


class MedicationEntry(BaseModel):
    category: MedicationCategory = Field(
        description="Use 'triptan' for migraine triptans (e.g. sumatriptan, rizatriptan) or 'painkiller' for general painkillers (e.g. ibuprofen, paracetamol)."
    )
    name: str | None = Field(
        default=None,
        max_length=80,
        description="Drug name only (e.g. 'Sumatriptan', 'Ibuprofen').",
    )
    dose: str | None = Field(
        default=None,
        max_length=60,
        description="Amount taken (e.g. '50mg', '400mg', '2 tablets'); null if not mentioned.",
    )
    responsive: bool | None = Field(
        default=None,
        description="True if the medication helped, False if it did not help, null if unmentioned.",
    )


class HeadacheDetails(BaseModel):
    intensity: HeadacheIntensity = "medium"
    medication_taken: bool = False
    medications: list[MedicationEntry] = Field(default_factory=list)
    duration_hours: float | None = Field(default=None, ge=0, le=MAX_DURATION_HOURS)
    duration_pre_meds_hours: float | None = Field(
        default=None, ge=0, le=MAX_DURATION_HOURS
    )
    duration_post_meds_hours: float | None = Field(
        default=None, ge=0, le=MAX_DURATION_HOURS
    )

    @field_validator("medications")
    @classmethod
    def disallow_triptans_for_headache(
        cls,
        medications: list[MedicationEntry],
    ) -> list[MedicationEntry]:
        for entry in medications:
            if entry.category == "triptan":
                raise ValueError("Triptans are only logged for migraines, not headaches")
        return medications


class MigraineDetails(BaseModel):
    with_aura: bool = False
    nausea: bool = False
    vomiting: bool = False
    medication_taken: bool = False
    medications: list[MedicationEntry] = Field(default_factory=list)
    duration_hours: float | None = Field(default=None, ge=0, le=MAX_DURATION_HOURS)
    duration_pre_meds_hours: float | None = Field(
        default=None, ge=0, le=MAX_DURATION_HOURS
    )
    duration_post_meds_hours: float | None = Field(
        default=None, ge=0, le=MAX_DURATION_HOURS
    )
    other_symptoms: dict[str, str] = Field(default_factory=dict)


class CheckInCreate(BaseModel):
    recorded_at: datetime | None = None
    episode_status: EpisodeStatus | None = None
    pain_severity: int | None = Field(default=None, ge=1, le=10)
    sleep_hours: float | None = Field(default=None, ge=0, le=24)
    cycle_day: int | None = Field(default=None, ge=1, le=MAX_CYCLE_DAY)
    episode_details: dict[str, Any] = Field(default_factory=dict)
    custom_fields: dict[str, Any] = Field(default_factory=dict)
    raw_text: str | None = Field(default=None, max_length=5000)
    source: CheckInSource = "manual"
    on_conflict: ConflictPolicy = "ask"
    meals_mode: MealsMergeMode = "append"

    @model_validator(mode="after")
    def validate_episode_and_presence(self) -> "CheckInCreate":
        has_raw_text = bool(self.raw_text and self.raw_text.strip())
        has_any_data = any(
            [
                self.episode_status is not None,
                self.sleep_hours is not None,
                self.cycle_day is not None,
                bool(self.custom_fields),
                has_raw_text,
            ]
        )
        if not has_any_data:
            raise ValueError("Provide at least one data point to save a check-in")

        if self.episode_status is None:
            if self.pain_severity is not None:
                raise ValueError(
                    "pain_severity requires episode_status to be set to migraine"
                )
            self.episode_details = {}
            return self

        if self.episode_status == "crystal_clear":
            if self.pain_severity is not None:
                raise ValueError(
                    "pain_severity cannot be set when episode_status is crystal_clear"
                )
            self.episode_details = {}
            return self

        if self.episode_status == "headache":
            if self.pain_severity is not None:
                raise ValueError(
                    "Headaches use intensity (light, medium, severe) rather than pain_severity"
                )
            validated_headache = HeadacheDetails.model_validate(self.episode_details)
            self.episode_details = validated_headache.model_dump(
                exclude_none=True,
                exclude_unset=True,
            )
            return self

        validated_migraine = MigraineDetails.model_validate(self.episode_details)
        self.episode_details = validated_migraine.model_dump(
            exclude_none=True,
            exclude_unset=True,
        )
        return self


class FieldConflict(BaseModel):
    field: str
    label: str
    existing_value: Any
    incoming_value: Any


class CheckInResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    recorded_at: datetime
    episode_status: EpisodeStatus | None
    pain_severity: int | None
    sleep_hours: float | None
    cycle_day: int | None
    episode_details: dict[str, Any]
    custom_fields: dict[str, Any]
    raw_text: str | None
    source: str
    created_at: datetime


class CheckInListResponse(BaseModel):
    items: list[CheckInResponse]
    suggested_cycle_day: int | None
