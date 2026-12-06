import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ConfirmDialog } from "./ConfirmDialog";

describe("ConfirmDialog", () => {
  it("renders an accessible modal dialog, focuses it on open, and closes on Escape", () => {
    const onCancel = vi.fn();

    render(
      <ConfirmDialog
        title="Confirm action"
        onCancel={onCancel}
        actions={<button type="button">Confirm</button>}
      >
        <p>Dialog body text</p>
      </ConfirmDialog>,
    );

    const dialog = screen.getByRole("dialog", { name: "Confirm action" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(document.activeElement).toBe(dialog);

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("closes when clicking the backdrop but not when clicking inside the dialog", () => {
    const onCancel = vi.fn();

    render(
      <ConfirmDialog
        title="Confirm action"
        onCancel={onCancel}
        actions={<button type="button">Confirm</button>}
      >
        <p>Dialog body text</p>
      </ConfirmDialog>,
    );

    fireEvent.click(screen.getByText("Dialog body text"));
    expect(onCancel).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("presentation"));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

