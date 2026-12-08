from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

from app.schemas.checkin import (
    MAX_CYCLE_DAY,
    MAX_DURATION_HOURS,
    EpisodeStatus,
    HeadacheIntensity,
    MedicationEntry,
)

SleepQuality = Literal["none", "poor", "ok", "good"]
ExerciseIntensity = Literal["light", "moderate", "intense"]
DayType = Literal["work_day", "day_off"]
StressLevel = Literal["low", "moderate", "high"]
MealType = Literal["breakfast", "brunch", "lunch", "dinner", "snack"]


class ExtractedMeal(BaseModel):
    type: MealType
    time: str | None = None
    description: str = Field(min_length=1, max_length=200)


class SuggestedCustomField(BaseModel):
    # Extra triggers or symptoms from free text that do not fit a standard field.
    name: str = Field(min_length=1, max_length=60)
    value: str = Field(min_length=1, max_length=200)
    reason: str | None = Field(default=None, max_length=200)


class EpisodeExtractionFields(BaseModel):
    # Condition-specific (migraine / headache) fields extracted from free text.
    episode_status: EpisodeStatus | None = Field(
        default=None,
        description="Set to 'migraine', 'headache', or 'crystal_clear' when stated; null if head status is not mentioned.",
    )
    pain_severity: int | None = Field(
        default=None,
        ge=1,
        le=10,
        description="Migraine pain score from 1 to 10 (e.g. '7 out of 10' -> 7, or a sensible estimate from descriptive wording such as 'mild' -> 3 or 'really bad' -> 8). Only for migraines.",
    )
    headache_intensity: HeadacheIntensity | None = Field(
        default=None,
        description="Headache intensity ('light', 'medium', or 'severe') when episode_status is 'headache'.",
    )
    with_aura: bool | None = Field(
        default=None,
        description="True if aura occurred, False if explicitly denied (e.g. 'no aura' or 'didn't have an aura'), null if unmentioned.",
    )
    nausea: bool | None = Field(
        default=None,
        description="True if nauseous, False if explicitly denied, null if unmentioned.",
    )
    vomiting: bool | None = Field(
        default=None,
        description="True if vomited or was sick, False if explicitly denied (e.g. 'wasn't sick'), null if unmentioned.",
    )
    medications: list[MedicationEntry] = Field(default_factory=list)
    duration_hours: float | None = Field(default=None, ge=0, le=MAX_DURATION_HOURS)
    duration_pre_meds_hours: float | None = Field(
        default=None, ge=0, le=MAX_DURATION_HOURS
    )
    duration_post_meds_hours: float | None = Field(
        default=None, ge=0, le=MAX_DURATION_HOURS
    )
    other_symptoms: dict[str, str] = Field(
        default_factory=dict,
        description="Only genuine extra migraine symptoms not listed above (e.g. light_sensitivity, neck_stiffness). Leave as {} if none; never emit 'None', habits, or wishes.",
    )


class DailyHabitExtractionFields(BaseModel):
    # Condition-agnostic daily habits and circumstances shared across all users.
    sleep_hours: float | None = Field(default=None, ge=0, le=24)
    bedtime: str | None = Field(default=None, max_length=20)
    sleep_quality: SleepQuality | None = None
    woke_in_night: bool | None = None
    night_wakeups: int | None = Field(default=None, ge=0, le=20)
    water_litres: float | None = Field(default=None, ge=0, le=20)
    exercise_aerobic_mins: int | None = Field(default=None, ge=0, le=600)
    exercise_anaerobic_mins: int | None = Field(default=None, ge=0, le=600)
    exercise_intensity: ExerciseIntensity | None = None
    meals: list[ExtractedMeal] = Field(default_factory=list)
    day_type: DayType | None = None
    stress_level: StressLevel | None = None
    cycle_day: int | None = Field(default=None, ge=1, le=MAX_CYCLE_DAY)


class FreeTextLLMOutput(EpisodeExtractionFields, DailyHabitExtractionFields):
    # Combines both halves into one flat JSON Schema for the AI while keeping
    # episode fields and daily habit fields cleanly separated in Python.
    suggested_fields: list[SuggestedCustomField] = Field(
        default_factory=list,
        description="Optional list of potentially clinically significant untracked migraine triggers, protective habits, or symptoms NOT covered by any standard field above (e.g. caffeine, barometric pressure, skipped meal). Leave empty [] on ordinary notes.",
    )


class CheckInExtractionRequest(BaseModel):
    raw_text: str = Field(min_length=1, max_length=5000)

    @field_validator("raw_text")
    @classmethod
    def reject_blank_raw_text(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Note cannot be blank")
        return value


class CheckInExtractionResponse(BaseModel):
    # Canonical review draft matching POST /api/v1/checkins so the user can
    # inspect and save it without losing same-day merge or conflict checks.
    raw_text: str
    episode_status: EpisodeStatus | None = None
    pain_severity: int | None = None
    episode_details: dict[str, Any] = Field(default_factory=dict)
    sleep_hours: float | None = None
    cycle_day: int | None = None
    custom_fields: dict[str, Any] = Field(default_factory=dict)
    suggested_fields: list[SuggestedCustomField] = Field(default_factory=list)
