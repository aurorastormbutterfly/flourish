import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CheckInConflictError } from "@/lib/checkins";
import { CheckInForm } from "./CheckInForm";

describe("CheckInForm", () => {
  it("blocks empty submissions when no data points are entered", async () => {
    const onSubmit = vi.fn();

    render(<CheckInForm suggestedCycleDay={null} onSubmitCheckIn={onSubmit} />);

    fireEvent.click(screen.getByRole("button", { name: /save check-in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /enter at least one detail/i,
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("allows logging a single daily metric without selecting a head status", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(<CheckInForm suggestedCycleDay={null} onSubmitCheckIn={onSubmit} />);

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

    expect(screen.getByText("Daily log")).toBeInTheDocument();
    expect(screen.getByLabelText("Cycle day")).toHaveValue(14);

    fireEvent.click(screen.getByRole("button", { name: /^crystal clear$/i }));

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

    fireEvent.change(screen.getByLabelText(/day type/i), {
      target: { value: "work_day" },
    });
    fireEvent.change(screen.getByLabelText(/stress level/i), {
      target: { value: "high" },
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
            label: "Sleep (hours)",
            existing_value: 7,
            incoming_value: 6.5,
          },
        ]),
      )
      .mockResolvedValueOnce(undefined);

    render(<CheckInForm suggestedCycleDay={null} onSubmitCheckIn={onSubmit} />);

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
            label: "Sleep (hours)",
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

    fireEvent.change(screen.getByLabelText(/sleep \(hours\)/i), {
      target: { value: "6.5" },
    });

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
});
