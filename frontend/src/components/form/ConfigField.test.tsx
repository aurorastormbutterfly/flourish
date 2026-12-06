import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DailyFieldConfig } from "@/components/checkin/checkinConfig";
import { createInitialDailyLogDraft } from "@/lib/checkinDraft";
import { ConfigField } from "./ConfigField";

describe("ConfigField", () => {
  it("renders a select field from config and emits a typed patch on change", () => {
    const onChange = vi.fn();
    const config: DailyFieldConfig = {
      kind: "select",
      key: "stressLevel",
      id: "stress-select",
      label: "Stress level",
      placeholderOption: "Select stress",
      options: [
        { value: "low", label: "Low" },
        { value: "high", label: "High" },
      ],
    };

    render(
      <ConfigField
        config={config}
        draft={createInitialDailyLogDraft(null)}
        onChange={onChange}
      />,
    );

    fireEvent.change(screen.getByLabelText("Stress level"), {
      target: { value: "high" },
    });

    expect(onChange).toHaveBeenCalledWith({ stressLevel: "high" });
  });

  it("hides conditional fields when showWhen returns false", () => {
    const config: DailyFieldConfig = {
      kind: "number",
      key: "nightWakeups",
      id: "wakeups",
      label: "Approx. times woken",
      showWhen: (draft) => draft.wokeInNight,
    };

    const { rerender } = render(
      <ConfigField
        config={config}
        draft={createInitialDailyLogDraft(null)}
        onChange={vi.fn()}
      />,
    );
    expect(screen.queryByLabelText("Approx. times woken")).toBeNull();

    rerender(
      <ConfigField
        config={config}
        draft={{ ...createInitialDailyLogDraft(null), wokeInNight: true }}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByLabelText("Approx. times woken")).toBeInTheDocument();
  });
});
