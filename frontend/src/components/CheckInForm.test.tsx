import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api";
import { CheckInConflictError } from "@/lib/checkins";
import type { CheckInExtractionResponse } from "@/lib/checkinTypes";
import { createFreeTextCheckInReviewDraft } from "@/lib/freeTextCheckInReviewDraft";
import { saveFreeTextDraft } from "@/lib/freeTextDraftStorage";
import { CheckInForm } from "./CheckInForm";

function openSection(sectionLabel: string) {
  fireEvent.click(screen.getByRole("button", { name: sectionLabel }));
}

describe("CheckInForm", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("blocks empty submissions when no data points are entered", async () => {
    const onSubmit = vi.fn();

    render(<CheckInForm suggestedCycleDay={null} onSubmitCheckIn={onSubmit} />);

    openSection("Sleep");
    fireEvent.click(screen.getByRole("button", { name: /save check-in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /enter at least one detail/i,
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("allows logging a single daily metric without selecting a head status", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(<CheckInForm suggestedCycleDay={null} onSubmitCheckIn={onSubmit} />);

    openSection("Sleep");
    fireEvent.change(screen.getByLabelText(/sleep \(hours\)/i), {
      target: { value: "7.5" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save check-in/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          episode_status: null,
          pain_severity: null,
          sleep_hours: 7.5,
          on_conflict: "ask",
          meals_mode: "append",
        }),
      );
    });
  });

  it("submits a crystal clear check-in with sleep, bedtime, exercise, meals mode, context, and cycle day", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(<CheckInForm suggestedCycleDay={14} onSubmitCheckIn={onSubmit} />);

    openSection("Day & cycle");
    expect(screen.getByText("Daily log")).toBeInTheDocument();
    expect(screen.getByLabelText("Cycle day")).toHaveValue(14);
    fireEvent.change(screen.getByLabelText(/day type/i), {
      target: { value: "work_day" },
    });
    fireEvent.change(screen.getByLabelText(/stress level/i), {
      target: { value: "high" },
    });

    openSection("Symptoms");
    fireEvent.click(screen.getByRole("button", { name: /^crystal clear$/i }));

    openSection("Sleep");
    fireEvent.change(screen.getByLabelText(/sleep \(hours\)/i), {
      target: { value: "6.5" },
    });
    fireEvent.change(screen.getByLabelText(/bedtime \(approx\.\)/i), {
      target: { value: "23:30" },
    });
    fireEvent.change(screen.getByLabelText(/sleep quality/i), {
      target: { value: "poor" },
    });
    fireEvent.click(screen.getByLabelText(/woke up in the night/i));
    fireEvent.change(screen.getByLabelText(/approx\. times woken/i), {
      target: { value: "2" },
    });

    openSection("Movement & hydration");
    fireEvent.change(screen.getByLabelText(/water \/ fluids \(litres\)/i), {
      target: { value: "2" },
    });
    expect(screen.queryByLabelText(/aerobic \/ cardio/i)).toBeNull();
    fireEvent.click(screen.getByLabelText(/i exercised today/i));
    fireEvent.change(screen.getByLabelText(/aerobic \/ cardio \(mins\)/i), {
      target: { value: "45" },
    });
    fireEvent.change(
      screen.getByLabelText(/anaerobic \/ strength & stretching \(mins\)/i),
      { target: { value: "20" } },
    );
    fireEvent.change(screen.getByLabelText(/exercise intensity/i), {
      target: { value: "moderate" },
    });

    openSection("Meals");
    fireEvent.click(screen.getByRole("button", { name: /\+ log meal/i }));
    expect(screen.queryByLabelText(/update existing meal/i)).toBeNull();
    fireEvent.change(screen.getByLabelText(/meal type/i), {
      target: { value: "breakfast" },
    });
    fireEvent.change(screen.getByLabelText(/meal time/i), {
      target: { value: "08:15" },
    });
    fireEvent.change(screen.getByLabelText(/food eaten/i), {
      target: { value: "Porridge and berries" },
    });

    fireEvent.click(screen.getByRole("button", { name: /save check-in/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        episode_status: "crystal_clear",
        pain_severity: null,
        sleep_hours: 6.5,
        cycle_day: 14,
        episode_details: {},
        custom_fields: {
          bedtime: "23:30",
          sleep_quality: "poor",
          woke_in_night: true,
          night_wakeups: 2,
          water_litres: 2,
          exercise_aerobic_mins: 45,
          exercise_anaerobic_mins: 20,
          exercise_intensity: "moderate",
          meals: [
            {
              type: "breakfast",
              time: "08:15",
              food: "Porridge and berries",
            },
          ],
          meals_count: 1,
          day_type: "work_day",
          stress_level: "high",
        },
        on_conflict: "ask",
        meals_mode: "append",
      });
    });

    expect(await screen.findByRole("status")).toHaveTextContent(
      /check-in saved/i,
    );
  });

  it("shows a conflict confirmation modal on 409 and retries with on_conflict replace", async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(
        new CheckInConflictError("Conflicting values found", [
          {
            field: "sleep_hours",
            existing_value: 7,
            incoming_value: 6.5,
          },
        ]),
      )
      .mockResolvedValueOnce(undefined);

    render(<CheckInForm suggestedCycleDay={null} onSubmitCheckIn={onSubmit} />);

    openSection("Sleep");
    fireEvent.change(screen.getByLabelText(/sleep \(hours\)/i), {
      target: { value: "6.5" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save check-in/i }));

    const conflictDialog = await screen.findByRole("dialog");
    expect(conflictDialog).toHaveTextContent(/sleep \(hours\)/i);
    expect(conflictDialog).toHaveTextContent(/currently 7/i);
    expect(conflictDialog).toHaveTextContent(/6\.5/i);

    fireEvent.click(
      screen.getByRole("button", { name: /replace existing values/i }),
    );

    await waitFor(() => {
      expect(onSubmit).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          sleep_hours: 6.5,
          on_conflict: "replace",
        }),
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      /check-in saved/i,
    );
  });

  it("prompts in a modal when logging a meal type already recorded today and merges into it", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const todayMeals = [
      { type: "breakfast" as const, time: "08:00", food: "Toast" },
    ];

    render(
      <CheckInForm
        suggestedCycleDay={null}
        todayMeals={todayMeals}
        onSubmitCheckIn={onSubmit}
      />,
    );

    openSection("Meals");
    fireEvent.click(screen.getByRole("button", { name: /\+ log meal/i }));
    fireEvent.change(screen.getByLabelText(/food eaten/i), {
      target: { value: "Orange juice" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save check-in/i }));

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent(/already logged breakfast today/i);
    expect(dialog).toHaveTextContent(/toast/i);
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: /add to existing breakfast/i }),
    );

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          meals_mode: "replace",
          custom_fields: {
            meals: [
              { type: "breakfast", time: "08:00", food: "Toast, Orange juice" },
            ],
            meals_count: 1,
          },
        }),
      );
    });
  });

  it("allows updating an existing meal directly via the Update existing meal checkbox without triggering a modal", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const todayMeals = [
      { type: "breakfast" as const, time: "08:00", food: "Toast" },
    ];

    render(
      <CheckInForm
        suggestedCycleDay={null}
        todayMeals={todayMeals}
        onSubmitCheckIn={onSubmit}
      />,
    );

    openSection("Meals");
    fireEvent.click(screen.getByRole("button", { name: /\+ log meal/i }));
    fireEvent.click(screen.getByLabelText(/update existing meal/i));
    expect(screen.getByLabelText(/which meal/i)).toHaveValue("0");
    fireEvent.change(screen.getByLabelText(/food eaten/i), {
      target: { value: "Orange juice" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save check-in/i }));

    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          meals_mode: "replace",
          custom_fields: {
            meals: [
              { type: "breakfast", time: "08:00", food: "Toast, Orange juice" },
            ],
            meals_count: 1,
          },
        }),
      );
    });
  });

  it("prompts sequentially when two duplicate meals and a scalar conflict are submitted together", async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(
        new CheckInConflictError("Conflicting values", [
          {
            field: "sleep_hours",
            existing_value: 7,
            incoming_value: 6.5,
          },
        ]),
      )
      .mockResolvedValueOnce(undefined);
    const todayMeals = [
      { type: "breakfast" as const, time: "08:00", food: "Toast" },
      { type: "lunch" as const, time: "13:00", food: "Soup" },
    ];

    render(
      <CheckInForm
        suggestedCycleDay={null}
        todayMeals={todayMeals}
        onSubmitCheckIn={onSubmit}
      />,
    );

    openSection("Sleep");
    fireEvent.change(screen.getByLabelText(/sleep \(hours\)/i), {
      target: { value: "6.5" },
    });

    openSection("Meals");
    fireEvent.click(screen.getByRole("button", { name: /\+ log meal/i }));
    fireEvent.click(screen.getByRole("button", { name: /\+ log meal/i }));

    const mealTypeSelects = screen.getAllByLabelText(/meal type/i);
    const foodInputs = screen.getAllByLabelText(/food eaten/i);

    fireEvent.change(mealTypeSelects[0], { target: { value: "breakfast" } });
    fireEvent.change(foodInputs[0], { target: { value: "Orange juice" } });
    fireEvent.change(mealTypeSelects[1], { target: { value: "lunch" } });
    fireEvent.change(foodInputs[1], { target: { value: "Bread roll" } });

    fireEvent.click(screen.getByRole("button", { name: /save check-in/i }));

    // Modal 1: Breakfast duplicate
    expect(await screen.findByRole("dialog")).toHaveTextContent(
      /already logged breakfast today/i,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /add to existing breakfast/i }),
    );

    // Modal 2: Lunch duplicate
    expect(await screen.findByRole("dialog")).toHaveTextContent(
      /already logged lunch today/i,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /add to existing lunch/i }),
    );

    // Modal 3: Sleep 409 conflict
    expect(await screen.findByRole("dialog")).toHaveTextContent(
      /sleep \(hours\)/i,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /replace existing values/i }),
    );

    await waitFor(() => {
      expect(onSubmit).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          sleep_hours: 6.5,
          on_conflict: "replace",
          meals_mode: "replace",
          custom_fields: {
            meals: [
              { type: "breakfast", time: "08:00", food: "Toast, Orange juice" },
              { type: "lunch", time: "13:00", food: "Soup, Bread roll" },
            ],
            meals_count: 2,
          },
        }),
      );
    });
  });

  it("resets cycle day to 1 when clicking Started period", () => {
    render(<CheckInForm suggestedCycleDay={27} onSubmitCheckIn={vi.fn()} />);

    openSection("Day & cycle");
    const cycleInput = screen.getByLabelText("Cycle day");
    expect(cycleInput).toHaveValue(27);

    fireEvent.click(
      screen.getByRole("button", { name: /started period \(day 1\)/i }),
    );
    expect(cycleInput).toHaveValue(1);
  });

  it("reveals migraine details, triptan meds, split durations, and other symptoms", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(<CheckInForm suggestedCycleDay={null} onSubmitCheckIn={onSubmit} />);

    openSection("Symptoms");
    fireEvent.click(screen.getByRole("button", { name: /^migraine$/i }));

    fireEvent.change(screen.getByLabelText(/pain severity/i), {
      target: { value: "8" },
    });
    fireEvent.click(screen.getByLabelText(/with aura/i));
    fireEvent.click(screen.getByLabelText(/nausea/i));
    fireEvent.click(screen.getByLabelText(/medication taken/i));

    fireEvent.change(screen.getByLabelText(/medication type/i), {
      target: { value: "triptan" },
    });
    fireEvent.change(screen.getByLabelText(/medication name/i), {
      target: { value: "Sumatriptan" },
    });
    fireEvent.change(screen.getByLabelText(/dose/i), {
      target: { value: "50mg" },
    });
    fireEvent.change(screen.getByLabelText(/responsive/i), {
      target: { value: "yes" },
    });
    fireEvent.change(screen.getByLabelText(/before meds \(hours\)/i), {
      target: { value: "1.5" },
    });
    fireEvent.change(screen.getByLabelText(/after meds \(hours\)/i), {
      target: { value: "2" },
    });

    fireEvent.click(screen.getByRole("button", { name: /add symptom/i }));
    fireEvent.change(screen.getByLabelText(/symptom name/i), {
      target: { value: "light_sensitivity" },
    });
    fireEvent.change(screen.getByLabelText(/symptom detail/i), {
      target: { value: "high" },
    });

    fireEvent.click(screen.getByRole("button", { name: /save check-in/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        episode_status: "migraine",
        pain_severity: 8,
        sleep_hours: null,
        cycle_day: null,
        episode_details: {
          with_aura: true,
          nausea: true,
          vomiting: false,
          medication_taken: true,
          medications: [
            {
              category: "triptan",
              name: "Sumatriptan",
              dose: "50mg",
              responsive: true,
            },
          ],
          duration_pre_meds_hours: 1.5,
          duration_post_meds_hours: 2,
          other_symptoms: { light_sensitivity: "high" },
        },
        custom_fields: {},
        on_conflict: "ask",
        meals_mode: "append",
      });
    });
  });

  it("shows headache intensity options and restricts medication type to painkillers", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(<CheckInForm suggestedCycleDay={null} onSubmitCheckIn={onSubmit} />);

    openSection("Symptoms");
    fireEvent.click(screen.getByRole("button", { name: /^headache$/i }));
    fireEvent.click(screen.getByLabelText(/^severe$/i));
    fireEvent.click(screen.getByLabelText(/medication taken/i));

    expect(screen.queryByRole("option", { name: /triptan/i })).toBeNull();

    fireEvent.change(screen.getByLabelText(/medication name/i), {
      target: { value: "Ibuprofen" },
    });
    fireEvent.change(screen.getByLabelText(/dose/i), {
      target: { value: "400mg" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save check-in/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          episode_status: "headache",
          pain_severity: null,
          episode_details: expect.objectContaining({
            intensity: "severe",
            medication_taken: true,
            medications: [
              {
                category: "painkiller",
                name: "Ibuprofen",
                dose: "400mg",
                responsive: null,
              },
            ],
          }),
        }),
      );
    });
  });

  describe("free-text note extraction and dictation", () => {
    afterEach(() => {
      delete (window as unknown as Record<string, unknown>).SpeechRecognition;
      delete (window as unknown as Record<string, unknown>)
        .webkitSpeechRecognition;
    });

    it("opens a focused review modal with only extracted fields, lets the user edit, and saves directly", async () => {
      const extractedDraft: CheckInExtractionResponse = {
        raw_text:
          "Bad migraine today, 9/10 pain with nausea, 3h poor sleep, 3 coffees.",
        episode_status: "migraine",
        pain_severity: 9,
        episode_details: {
          nausea: true,
        },
        sleep_hours: 3,
        cycle_day: null,
        custom_fields: {
          sleep_quality: "poor",
          water_litres: 0,
        },
        untracked_factors: [
          {
            name: "caffeine_cups",
            value: "3",
            reason: "Mentioned 3 coffees",
          },
        ],
      };
      const onExtract = vi.fn().mockResolvedValue(extractedDraft);
      const onSubmit = vi.fn().mockResolvedValue(undefined);

      render(
        <CheckInForm
          suggestedCycleDay={null}
          onExtractNote={onExtract}
          onSubmitCheckIn={onSubmit}
        />,
      );

      expect(
        screen.queryByRole("button", { name: /dictate note/i }),
      ).toBeNull();

      fireEvent.change(screen.getByLabelText(/quick update/i), {
        target: { value: extractedDraft.raw_text },
      });
      fireEvent.click(screen.getByRole("button", { name: /review & log/i }));

      expect(onExtract).toHaveBeenCalledWith(extractedDraft.raw_text);

      const reviewDialog = await screen.findByRole("dialog", {
        name: /review extracted details/i,
      });

      // Only extracted fields appear in the modal; unextracted noise and silent untracked factors stay hidden.
      expect(within(reviewDialog).getByLabelText(/head status/i)).toHaveValue(
        "migraine",
      );
      expect(within(reviewDialog).getByLabelText(/pain severity/i)).toHaveValue(
        9,
      );
      expect(within(reviewDialog).getByLabelText(/nausea/i)).toBeChecked();
      expect(within(reviewDialog).getByLabelText(/sleep \(hours\)/i)).toHaveValue(
        3,
      );
      expect(within(reviewDialog).getByLabelText(/sleep quality/i)).toHaveValue(
        "poor",
      );
      expect(
        within(reviewDialog).getByLabelText(/water \/ fluids \(litres\)/i),
      ).toHaveValue(0);

      expect(within(reviewDialog).queryByLabelText(/with aura/i)).toBeNull();
      expect(within(reviewDialog).queryByLabelText(/bedtime/i)).toBeNull();
      expect(within(reviewDialog).queryByLabelText(/stress level/i)).toBeNull();
      expect(within(reviewDialog).queryByText(/caffeine_cups/i)).toBeNull();

      // User adjusts pain severity and clears an unwanted 0L water guess before confirming.
      fireEvent.change(within(reviewDialog).getByLabelText(/pain severity/i), {
        target: { value: "8" },
      });
      fireEvent.change(
        within(reviewDialog).getByLabelText(/water \/ fluids \(litres\)/i),
        { target: { value: "" } },
      );
      fireEvent.click(
        within(reviewDialog).getByRole("button", { name: /confirm and save/i }),
      );

      await waitFor(() => {
        expect(onSubmit).toHaveBeenCalledWith(
          expect.objectContaining({
            episode_status: "migraine",
            pain_severity: 8,
            sleep_hours: 3,
            raw_text: extractedDraft.raw_text,
            source: "free_text",
            custom_fields: {
              sleep_quality: "poor",
              untracked_factors: extractedDraft.untracked_factors,
            },
          }),
        );
      });

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(await screen.findByRole("status")).toHaveTextContent(
        /check-in saved/i,
      );
    });

    it("cancels the review modal without saving or losing the typed note", async () => {
      const extractedDraft: CheckInExtractionResponse = {
        raw_text: "Light headache this afternoon.",
        episode_status: "headache",
        pain_severity: null,
        episode_details: { intensity: "light" },
        sleep_hours: null,
        cycle_day: null,
        custom_fields: {},
        untracked_factors: [],
      };
      const onExtract = vi.fn().mockResolvedValue(extractedDraft);
      const onSubmit = vi.fn();

      render(
        <CheckInForm
          suggestedCycleDay={null}
          onExtractNote={onExtract}
          onSubmitCheckIn={onSubmit}
        />,
      );

      const noteInput = screen.getByLabelText(/quick update/i);
      fireEvent.change(noteInput, { target: { value: extractedDraft.raw_text } });
      fireEvent.click(screen.getByRole("button", { name: /review & log/i }));

      const reviewDialog = await screen.findByRole("dialog", {
        name: /review extracted details/i,
      });
      fireEvent.click(
        within(reviewDialog).getByRole("button", { name: /cancel/i }),
      );

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(onSubmit).not.toHaveBeenCalled();
      expect(noteInput).toHaveValue(extractedDraft.raw_text);
    });

    it("shows an accessible error when note extraction fails", async () => {
      const onExtract = vi
        .fn()
        .mockRejectedValue(
          new ApiError(
            "AI extraction service is currently unavailable. Please try again shortly.",
            503,
          ),
        );

      render(
        <CheckInForm
          suggestedCycleDay={null}
          onExtractNote={onExtract}
          onSubmitCheckIn={vi.fn()}
        />,
      );

      fireEvent.change(screen.getByLabelText(/quick update/i), {
        target: { value: "Thumping migraine all morning." },
      });
      fireEvent.click(screen.getByRole("button", { name: /review & log/i }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        /ai extraction service is currently unavailable/i,
      );
    });

    it("supports browser voice dictation when SpeechRecognition is available", async () => {
      const createdInstances: FakeSpeechRecognition[] = [];

      class FakeSpeechRecognition {
        lang = "";
        continuous = false;
        interimResults = false;
        onresult: ((event: unknown) => void) | null = null;
        onerror: ((event: unknown) => void) | null = null;
        onend: (() => void) | null = null;
        start = vi.fn();
        stop = vi.fn();

        constructor() {
          createdInstances.push(this);
        }
      }

      (window as unknown as Record<string, unknown>).SpeechRecognition =
        FakeSpeechRecognition;

      render(
        <CheckInForm
          suggestedCycleDay={null}
          onExtractNote={vi.fn()}
          onSubmitCheckIn={vi.fn()}
        />,
      );

      const dictateButton = screen.getByRole("button", {
        name: /dictate note/i,
      });
      fireEvent.click(dictateButton);

      const activeInstance = createdInstances[0];
      expect(activeInstance).toBeDefined();
      expect(activeInstance.continuous).toBe(true);
      expect(activeInstance.start).toHaveBeenCalledTimes(1);
      expect(
        screen.getByRole("button", { name: /stop dictating/i }),
      ).toHaveAttribute("aria-pressed", "true");

      act(() => {
        activeInstance.onresult?.({
          resultIndex: 0,
          results: [
            {
              isFinal: true,
              0: { transcript: "Bad migraine after poor sleep" },
            },
          ],
        });
      });

      act(() => {
        activeInstance.onresult?.({
          resultIndex: 1,
          results: [
            {
              isFinal: true,
              0: { transcript: "Bad migraine after poor sleep" },
            },
            {
              isFinal: true,
              0: { transcript: "took sumatriptan 50mg stop dictating" },
            },
          ],
        });
      });

      expect(activeInstance.stop).toHaveBeenCalledTimes(1);
      await waitFor(() => {
        expect(screen.getByLabelText(/quick update/i)).toHaveValue(
          "Bad migraine after poor sleep took sumatriptan 50mg",
        );
      });
    });

    it("restores an interrupted review modal draft from sessionStorage on mount", async () => {
      const extracted: CheckInExtractionResponse = {
        raw_text: "Migraine 7/10 after 5h sleep.",
        episode_status: "migraine",
        pain_severity: 7,
        episode_details: {},
        sleep_hours: 5,
        cycle_day: null,
        custom_fields: {},
        untracked_factors: [],
      };
      saveFreeTextDraft(
        extracted.raw_text,
        createFreeTextCheckInReviewDraft(extracted),
      );

      render(
        <CheckInForm
          suggestedCycleDay={null}
          onExtractNote={vi.fn()}
          onSubmitCheckIn={vi.fn()}
        />,
      );

      const dialog = await screen.findByRole("dialog", {
        name: /review extracted details/i,
      });
      expect(within(dialog).getByLabelText(/sleep \(hours\)/i)).toHaveValue(5);
      expect(window.sessionStorage.getItem("flourish-free-text-draft")).not.toBeNull();
    });
  });
});
