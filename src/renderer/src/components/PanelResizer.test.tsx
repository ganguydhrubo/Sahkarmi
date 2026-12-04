import { fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PanelResizer, readPanelWidth, savePanelWidth } from "./PanelResizer";

function mount(options: {
  direction: "left" | "right";
  start?: number;
  max?: number | (() => number);
}) {
  const [width, setWidth] = createSignal(options.start ?? 300);
  const resize = vi.fn((value: number) => setWidth(value));
  const end = vi.fn();
  render(() => (
    <div>
      <PanelResizer
        label="Resize panel"
        controls="side-panel"
        direction={options.direction}
        value={width()}
        defaultValue={280}
        min={200}
        max={options.max ?? 500}
        onResize={resize}
        onResizeEnd={end}
        class="extra-class"
      />
    </div>
  ));
  return { handle: screen.getByRole("separator", { name: "Resize panel" }), resize, end, width };
}

function pointer(type: string, init: { clientX: number; pointerId?: number; button?: number }) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
  Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 1 });
  return event;
}

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.classList.remove("panel-resizing");
});

describe("PanelResizer", () => {
  it("exposes separator semantics and classes", () => {
    const { handle } = mount({ direction: "left" });
    expect(handle.tagName).toBe("HR");
    expect(handle).toHaveClass("panel-resizer", "no-drag", "extra-class");
    expect(handle).not.toHaveClass("panel-resizer-active");
    expect(handle).toHaveAttribute("tabindex", "0");
    expect(handle).toHaveAttribute("aria-controls", "side-panel");
    expect(handle).toHaveAttribute("aria-orientation", "vertical");
    expect(handle).toHaveAttribute("aria-valuemin", "200");
    expect(handle).toHaveAttribute("aria-valuemax", "500");
    expect(handle).toHaveAttribute("aria-valuenow", "300");
    expect(handle).toHaveAttribute("aria-valuetext", "300px");
  });

  it("moves by 12 px with arrow keys, mirrored for a right-side panel", async () => {
    const left = mount({ direction: "left" });
    await fireEvent.keyDown(left.handle, { key: "ArrowRight" });
    expect(left.resize).toHaveBeenLastCalledWith(312);
    expect(left.end).toHaveBeenLastCalledWith(312);
    expect(left.handle).toHaveAttribute("aria-valuenow", "312");
    await fireEvent.keyDown(left.handle, { key: "ArrowLeft" });
    expect(left.end).toHaveBeenLastCalledWith(300);
  });

  it("widens a right-side panel with ArrowLeft", async () => {
    const right = mount({ direction: "right" });
    await fireEvent.keyDown(right.handle, { key: "ArrowLeft" });
    expect(right.end).toHaveBeenLastCalledWith(312);
    await fireEvent.keyDown(right.handle, { key: "ArrowRight" });
    expect(right.end).toHaveBeenLastCalledWith(300);
  });

  it("jumps to bounds with Home and End and ignores other keys", async () => {
    const { handle, end } = mount({ direction: "left" });
    await fireEvent.keyDown(handle, { key: "Home" });
    expect(end).toHaveBeenLastCalledWith(200);
    await fireEvent.keyDown(handle, { key: "End" });
    expect(end).toHaveBeenLastCalledWith(500);
    end.mockClear();
    const event = new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true });
    handle.dispatchEvent(event);
    expect(end).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it("prevents default on handled keys", () => {
    const { handle } = mount({ direction: "left" });
    const event = new KeyboardEvent("keydown", { key: "Home", bubbles: true, cancelable: true });
    handle.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it("clamps keyboard moves at the edges", async () => {
    const { handle, end } = mount({ direction: "left", start: 495 });
    await fireEvent.keyDown(handle, { key: "ArrowRight" });
    expect(end).toHaveBeenLastCalledWith(500);
  });

  it("restores the default width on double-click", async () => {
    const { handle, resize, end } = mount({ direction: "left" });
    await fireEvent.dblClick(handle);
    expect(resize).toHaveBeenLastCalledWith(280);
    expect(end).toHaveBeenLastCalledWith(280);
  });

  it("reads a function max each time", async () => {
    let limit = 400;
    const { handle, end } = mount({ direction: "left", max: () => limit });
    expect(handle).toHaveAttribute("aria-valuemax", "400");
    limit = 450;
    await fireEvent.keyDown(handle, { key: "End" });
    expect(end).toHaveBeenLastCalledWith(450);
  });

  it("uses min as the maximum when max is smaller", () => {
    const { handle } = mount({ direction: "left", start: 200, max: 100 });
    expect(handle).toHaveAttribute("aria-valuemax", "200");
  });

  it("drags with the primary pointer and reports the final width", () => {
    const { handle, resize, end } = mount({ direction: "left" });
    handle.dispatchEvent(pointer("pointerdown", { clientX: 100, button: 0 }));
    expect(document.documentElement).toHaveClass("panel-resizing");
    window.dispatchEvent(pointer("pointermove", { clientX: 140 }));
    expect(resize).toHaveBeenLastCalledWith(340);
    expect(handle).toHaveClass("panel-resizer-active");
    window.dispatchEvent(pointer("pointermove", { clientX: 999, pointerId: 7 }));
    expect(resize).toHaveBeenLastCalledWith(340);
    expect(end).not.toHaveBeenCalled();
    window.dispatchEvent(pointer("pointerup", { clientX: 160 }));
    expect(end).toHaveBeenCalledTimes(1);
    expect(end).toHaveBeenLastCalledWith(360);
    expect(document.documentElement).not.toHaveClass("panel-resizing");
    expect(handle).not.toHaveClass("panel-resizer-active");
    window.dispatchEvent(pointer("pointermove", { clientX: 300 }));
    expect(resize).toHaveBeenLastCalledWith(360);
  });

  it("drags a right-side panel the other way and clamps", () => {
    const { handle, resize, end } = mount({ direction: "right" });
    handle.dispatchEvent(pointer("pointerdown", { clientX: 500, button: 0 }));
    window.dispatchEvent(pointer("pointermove", { clientX: 450 }));
    expect(resize).toHaveBeenLastCalledWith(350);
    window.dispatchEvent(pointer("pointermove", { clientX: 0 }));
    expect(resize).toHaveBeenLastCalledWith(500);
    window.dispatchEvent(pointer("pointerup", { clientX: 900 }));
    expect(end).toHaveBeenLastCalledWith(200);
  });

  it("ends a drag on blur with the last width", () => {
    const { handle, end } = mount({ direction: "left" });
    handle.dispatchEvent(pointer("pointerdown", { clientX: 0, button: 0 }));
    window.dispatchEvent(pointer("pointermove", { clientX: 30 }));
    window.dispatchEvent(new Event("blur"));
    expect(end).toHaveBeenLastCalledWith(330);
    expect(document.documentElement).not.toHaveClass("panel-resizing");
  });

  it("ignores non-primary buttons", () => {
    const { handle, resize } = mount({ direction: "left" });
    handle.dispatchEvent(pointer("pointerdown", { clientX: 0, button: 2 }));
    window.dispatchEvent(pointer("pointermove", { clientX: 50 }));
    expect(resize).not.toHaveBeenCalled();
    expect(document.documentElement).not.toHaveClass("panel-resizing");
  });

  it("pulls an out-of-bounds width back in when the window resizes", async () => {
    let limit = 500;
    const { resize, end } = mount({ direction: "left", start: 450, max: () => limit });
    await fireEvent(window, new Event("resize"));
    expect(end).not.toHaveBeenCalled();
    limit = 400;
    await fireEvent(window, new Event("resize"));
    expect(resize).toHaveBeenLastCalledWith(400);
    expect(end).toHaveBeenLastCalledWith(400);
  });
});

describe("panel width storage", () => {
  it("saves rounded whole numbers", () => {
    savePanelWidth("panel-test", 331.6);
    expect(window.localStorage.getItem("panel-test")).toBe("332");
  });

  it("reads a stored value clamped to the bounds", () => {
    window.localStorage.setItem("panel-test", "320");
    expect(readPanelWidth("panel-test", 250, 200, 500)).toBe(320);
    window.localStorage.setItem("panel-test", "900");
    expect(readPanelWidth("panel-test", 250, 200, 500)).toBe(500);
    window.localStorage.setItem("panel-test", "50");
    expect(readPanelWidth("panel-test", 250, 200, 500)).toBe(200);
    window.localStorage.setItem("panel-test", "310.5px");
    expect(readPanelWidth("panel-test", 250, 200, 500)).toBe(310.5);
  });

  it("falls back when nothing usable is stored", () => {
    expect(readPanelWidth("panel-missing", 250, 200, 500)).toBe(250);
    window.localStorage.setItem("panel-test", "wide");
    expect(readPanelWidth("panel-test", 999, 200, 500)).toBe(999);
  });
});
