import { fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, Show } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { Dialog } from "./Dialog";

function setup(options: { stay?: boolean; locked?: boolean } = {}) {
  const onClose = vi.fn();
  const [open, setOpen] = createSignal(false);
  render(() => (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <Show when={open()}>
        <Dialog
          title="Rename"
          subtitle="One line"
          stay={options.stay}
          locked={options.locked}
          onClose={() => {
            onClose();
            setOpen(false);
          }}
          foot={
            <>
              <button type="button" class="dlg-btn">
                Cancel
              </button>
              <button type="button" class="dlg-main">
                Save
              </button>
            </>
          }
        >
          <input aria-label="Name" />
        </Dialog>
      </Show>
    </>
  ));
  const opener = screen.getByRole("button", { name: "Open" });
  opener.focus();
  fireEvent.click(opener);
  return { onClose, opener, dialog: screen.getByRole("dialog") };
}

describe("Dialog", () => {
  it("has one head with the title, a close button, and focuses the first field", () => {
    const { dialog } = setup();
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(screen.getByRole("heading", { name: "Rename" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText("Name"));
  });

  it("closes on Esc and gives focus back to the opener", () => {
    const { onClose, opener, dialog } = setup();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("keeps Tab and Shift+Tab inside", () => {
    const { dialog } = setup();
    const field = screen.getByLabelText("Name");
    const close = screen.getByRole("button", { name: "Close" });
    const save = screen.getByRole("button", { name: "Save" });
    save.focus();
    fireEvent.keyDown(save, { key: "Tab" });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(save);
    field.focus();
    fireEvent.keyDown(field, { key: "Tab" });
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it("closes on a press on the backdrop, not inside", () => {
    const { onClose, dialog } = setup();
    fireEvent.pointerDown(dialog);
    expect(onClose).not.toHaveBeenCalled();
    const backdrop = dialog.parentElement as HTMLElement;
    fireEvent.pointerDown(backdrop);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("stays open on a backdrop press when it must, and ignores Esc while locked", () => {
    const first = setup({ stay: true });
    const backdrop = first.dialog.parentElement as HTMLElement;
    fireEvent.pointerDown(backdrop);
    expect(first.onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(first.onClose).toHaveBeenCalledTimes(1);
  });

  it("does nothing on Esc while locked", () => {
    const { onClose, dialog } = setup({ locked: true });
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });
});
