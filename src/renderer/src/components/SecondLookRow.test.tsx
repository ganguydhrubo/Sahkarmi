import { fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it, vi } from "vitest";
import { SecondLookRow } from "./SecondLookRow";
import { SECOND_LOOK } from "./second-look-words";

it("is off at first, saves the owner's limit, and is said in 17 languages (F1 point 6)", () => {
  expect(Object.keys(SECOND_LOOK)).toHaveLength(17);
  for (const [code, [label, hint]] of Object.entries(SECOND_LOOK)) {
    expect(label.length, code).toBeGreaterThan(8);
    expect(hint, code).toContain("0");
  }
  const onSave = vi.fn();
  render(() => <SecondLookRow above={0} onSave={onSave} />);
  const box = screen.getByRole("spinbutton");
  expect(box).toHaveValue(0);
  fireEvent.change(box, { target: { value: "5000" } });
  expect(onSave).toHaveBeenCalledWith(5000);
  fireEvent.change(box, { target: { value: "-1" } });
  expect(onSave).toHaveBeenCalledTimes(1);
});
