from app.schemas.checkin import MedicationEntry
from app.schemas.extraction import (
    ExtractedMeal,
    FreeTextLLMOutput,
    UntrackedFactor,
)
from app.services.extraction_service import extract_checkin_from_text

from tests.fakes import FakeLLMProvider


class TestExtractionInputHandling:
    def test_extract_checkin_sends_note_to_provider_and_preserves_raw_text(
        self,
    ) -> None:
        note_text = "Anything - it doesn't matter."
        fake_provider = FakeLLMProvider(FreeTextLLMOutput())

        draft = extract_checkin_from_text(note_text, fake_provider)

        assert fake_provider.last_user_prompt == note_text
        assert fake_provider.last_response_model is FreeTextLLMOutput
        assert draft.raw_text == note_text


class TestEpisodeExtraction:
    def test_extract_checkin_maps_episode_status(self) -> None:
        fake_provider = FakeLLMProvider(FreeTextLLMOutput(episode_status="migraine"))

        draft = extract_checkin_from_text("Had a migraine today.", fake_provider)

        assert draft.episode_status == "migraine"

    def test_extract_checkin_maps_associated_episode_details_that_are_stated(
        self,
    ) -> None:
        fake_provider = FakeLLMProvider(
            FreeTextLLMOutput(
                episode_status="migraine",
                pain_severity=7,
                with_aura=False,
                nausea=True,
                vomiting=False,
            )
        )

        note_text = (
            "Had a bad migraine today - 7 out of 10 for pain. "
            "I felt nauseous, but wasn't sick. At least I didn't have an aura."
        )
        draft = extract_checkin_from_text(note_text, fake_provider)

        assert draft.episode_status == "migraine"
        assert draft.pain_severity == 7
        assert draft.episode_details == {
            "with_aura": False,
            "nausea": True,
            "vomiting": False,
        }

    def test_extract_checkin_omits_unstated_episode_details(self) -> None:
        fake_provider = FakeLLMProvider(
            FreeTextLLMOutput(
                episode_status="migraine",
                pain_severity=None,
                with_aura=None,
                nausea=True,
                vomiting=None,
            )
        )

        note_text = "Had a migraine today. I felt nauseous."
        draft = extract_checkin_from_text(note_text, fake_provider)

        assert draft.episode_status == "migraine"
        assert draft.episode_details == {"nausea": True}
        assert draft.pain_severity is None

    def test_extract_checkin_maps_migraine_medications_and_durations(self) -> None:
        fake_provider = FakeLLMProvider(
            FreeTextLLMOutput(
                episode_status="migraine",
                medications=[
                    MedicationEntry(
                        category="triptan",
                        name="Sumatriptan",
                        dose="50mg",
                        responsive=True,
                    )
                ],
                duration_hours=3.5,
                duration_pre_meds_hours=1.5,
                duration_post_meds_hours=2.0,
            )
        )

        draft = extract_checkin_from_text(
            "Migraine built for 1.5h, took sumatriptan 50mg and it cleared after 2h.",
            fake_provider,
        )

        assert draft.episode_details == {
            "medication_taken": True,
            "medications": [
                {
                    "category": "triptan",
                    "name": "Sumatriptan",
                    "dose": "50mg",
                    "responsive": True,
                }
            ],
            "duration_pre_meds_hours": 1.5,
            "duration_post_meds_hours": 2.0,
        }

    def test_extract_checkin_maps_headache_and_strips_migraine_only_fields(
        self,
    ) -> None:
        # Even if the AI mistakenly outputs migraine-only fields (pain_severity,
        # aura, or a triptan) for a headache, Flourish's clinical rules strip them.
        fake_provider = FakeLLMProvider(
            FreeTextLLMOutput(
                episode_status="headache",
                pain_severity=5,
                headache_intensity="medium",
                with_aura=True,
                medications=[
                    MedicationEntry(
                        category="painkiller", name="Ibuprofen", dose="400mg"
                    ),
                    MedicationEntry(
                        category="triptan", name="Sumatriptan", dose="50mg"
                    ),
                ],
            )
        )

        draft = extract_checkin_from_text(
            "Medium tension headache, took 400mg ibuprofen.",
            fake_provider,
        )

        assert draft.episode_status == "headache"
        assert draft.pain_severity is None
        assert draft.episode_details == {
            "intensity": "medium",
            "medication_taken": True,
            "medications": [
                {
                    "category": "painkiller",
                    "name": "Ibuprofen",
                    "dose": "400mg",
                }
            ],
        }

    def test_extract_checkin_clears_episode_fields_on_crystal_clear_day(self) -> None:
        fake_provider = FakeLLMProvider(
            FreeTextLLMOutput(
                episode_status="crystal_clear",
                pain_severity=2,
                nausea=True,
            )
        )

        draft = extract_checkin_from_text("Crystal clear head all day.", fake_provider)

        assert draft.episode_status == "crystal_clear"
        assert draft.pain_severity is None
        assert draft.episode_details == {}

    def test_extract_checkin_infers_migraine_when_model_omits_status_but_extracts_migraine_fields(
        self,
    ) -> None:
        fake_provider = FakeLLMProvider(
            FreeTextLLMOutput(
                episode_status=None,
                pain_severity=7,
                nausea=True,
                medications=[
                    MedicationEntry(
                        category="triptan",
                        name="Sumatriptan",
                        dose="50mg",
                    )
                ],
            )
        )

        draft = extract_checkin_from_text(
            "add migraine today's 7/10 pain with nausea took so much trip tan 50 mg",
            fake_provider,
        )

        assert draft.episode_status == "migraine"
        assert draft.pain_severity == 7
        assert draft.episode_details["nausea"] is True
        assert draft.episode_details["medication_taken"] is True


class TestDailyHabitExtraction:
    def test_extract_checkin_maps_sleep_and_cycle_fields(self) -> None:
        fake_provider = FakeLLMProvider(
            FreeTextLLMOutput(
                sleep_hours=5.5,
                cycle_day=26,
                bedtime="23:30",
                sleep_quality="poor",
                woke_in_night=True,
                night_wakeups=2,
            )
        )

        draft = extract_checkin_from_text(
            "Went to bed around 23:30, 5.5h poor sleep, woke twice. Cycle day 26.",
            fake_provider,
        )

        assert draft.sleep_hours == 5.5
        assert draft.cycle_day == 26
        assert draft.custom_fields == {
            "bedtime": "23:30",
            "sleep_quality": "poor",
            "woke_in_night": True,
            "night_wakeups": 2,
        }

    def test_extract_checkin_maps_daily_habits_and_omits_unstated_ones(self) -> None:
        fake_provider = FakeLLMProvider(
            FreeTextLLMOutput(
                water_litres=2.0,
                exercise_aerobic_mins=30,
                exercise_intensity="moderate",
                day_type="work_day",
                stress_level="high",
            )
        )

        draft = extract_checkin_from_text(
            "Stressful work day, drank 2L water and did a 30 min moderate run.",
            fake_provider,
        )

        assert draft.custom_fields == {
            "water_litres": 2.0,
            "exercise_aerobic_mins": 30,
            "exercise_intensity": "moderate",
            "day_type": "work_day",
            "stress_level": "high",
        }

    def test_extract_checkin_maps_meals_and_calculates_meals_count(self) -> None:
        fake_provider = FakeLLMProvider(
            FreeTextLLMOutput(
                meals=[
                    ExtractedMeal(
                        type="breakfast", time="08:30", description="Porridge"
                    ),
                    ExtractedMeal(type="lunch", description="Cheese sandwich"),
                ]
            )
        )

        draft = extract_checkin_from_text(
            "Porridge at 8:30 and a cheese sandwich for lunch.",
            fake_provider,
        )

        assert draft.custom_fields == {
            "meals": [
                {"type": "breakfast", "time": "08:30", "description": "Porridge"},
                {"type": "lunch", "description": "Cheese sandwich"},
            ],
            "meals_count": 2,
        }

    def test_extract_checkin_rounds_extracted_floats_to_two_decimal_places(
        self,
    ) -> None:
        fake_provider = FakeLLMProvider(
            FreeTextLLMOutput(
                episode_status="migraine",
                duration_pre_meds_hours=1.3333333,
                duration_post_meds_hours=0.1666666,
                sleep_hours=5.8333333,
                water_litres=1.6666666,
            )
        )

        draft = extract_checkin_from_text("Migraine with poor sleep.", fake_provider)

        assert draft.episode_details == {
            "duration_pre_meds_hours": 1.33,
            "duration_post_meds_hours": 0.17,
        }
        assert draft.sleep_hours == 5.83
        assert draft.custom_fields == {"water_litres": 1.67}


class TestUntrackedFactorsAndPlaceholders:
    def test_extract_checkin_passes_through_untracked_factors(self) -> None:
        fake_provider = FakeLLMProvider(
            FreeTextLLMOutput(
                untracked_factors=[
                    UntrackedFactor(
                        name="caffeine_cups",
                        value="3",
                        reason="Mentioned 3 coffees",
                    )
                ]
            )
        )

        draft = extract_checkin_from_text("Had 3 coffees before noon.", fake_provider)

        assert draft.untracked_factors == [
            UntrackedFactor(
                name="caffeine_cups",
                value="3",
                reason="Mentioned 3 coffees",
            )
        ]

    def test_extract_checkin_strips_placeholder_values_from_other_symptoms_and_untracked_factors(
        self,
    ) -> None:
        fake_provider = FakeLLMProvider(
            FreeTextLLMOutput(
                episode_status="migraine",
                other_symptoms={
                    "description": "None",
                    "light_sensitivity": "severe",
                    "extra": "n/a",
                },
                untracked_factors=[
                    UntrackedFactor(name="weather", value="None"),
                    UntrackedFactor(name="screen_time", value="null"),
                    UntrackedFactor(name="extra", value="unknown"),
                    UntrackedFactor(
                        name="caffeine_cups",
                        value="3",
                        reason="Mentioned 3 coffees",
                    ),
                ],
            )
        )

        draft = extract_checkin_from_text(
            "Migraine with severe light sensitivity after 3 coffees.",
            fake_provider,
        )

        assert draft.episode_details == {
            "other_symptoms": {"light_sensitivity": "severe"},
        }
        assert draft.untracked_factors == [
            UntrackedFactor(
                name="caffeine_cups",
                value="3",
                reason="Mentioned 3 coffees",
            )
        ]

    def test_extract_checkin_omits_other_symptoms_when_only_placeholders_returned(
        self,
    ) -> None:
        fake_provider = FakeLLMProvider(
            FreeTextLLMOutput(
                episode_status="migraine",
                other_symptoms={"description": "None", "extra": "N/A"},
            )
        )

        draft = extract_checkin_from_text("Had a migraine today.", fake_provider)

        assert draft.episode_details == {}
