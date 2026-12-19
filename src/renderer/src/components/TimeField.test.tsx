import { fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "../preferences";
import { formatClock, parseClock, TimeField } from "./TimeField";

afterEach(() => setLanguage("en"));

function field() {
  const [value, setValue] = createSignal("09:30");
  render(() => <TimeField label="Time" value={value()} onChange={setValue} />);
  return { box: screen.getByRole("combobox", { name: "Time" }) as HTMLInputElement, value };
}

describe("TimeField", () => {
  it("12-hour language: shows 9:30 AM, takes a typed 6:44 pm, refuses 13:70", () => {
    const { box, value } = field();
    expect(box.value).toBe(formatClock("09:30", "en-US"));
    fireEvent.input(box, { target: { value: "6:44 pm" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(value()).toBe("18:44");
    expect(box.value).toBe(formatClock("18:44", "en-US"));
    fireEvent.input(box, { target: { value: "13:70" } });
    fireEvent.blur(box);
    expect(value()).toBe("18:44");
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("That is not a time");
  });

  it("24-hour language: shows 09:30 and takes a typed 18:44", () => {
    setLanguage("de");
    const { box, value } = field();
    expect(box.value).toBe("09:30");
    fireEvent.input(box, { target: { value: "18:44" } });
    fireEvent.blur(box);
    expect(value()).toBe("18:44");
    expect(box.value).toBe("18:44");
  });

  it("reads the written forms people type", () => {
    expect(parseClock("9:10", "de-DE")).toBe("09:10");
    expect(parseClock("18.44", "de-DE")).toBe("18:44");
    expect(parseClock("12:05 am", "en-US")).toBe("00:05");
    expect(parseClock("12 pm", "en-US")).toBe("12:00");
    expect(parseClock("7", "en-GB")).toBe("07:00");
    expect(parseClock(formatClock("21:15", "ja-JP"), "ja-JP")).toBe("21:15");
    expect(parseClock("25:00", "de-DE")).toBeNull();
    expect(parseClock("13 pm", "en-US")).toBeNull();
    expect(parseClock("soon", "en-US")).toBeNull();
  });
});
