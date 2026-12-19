import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { LANGUAGE_OPTIONS } from "../i18n";
import { LanguageWheel } from "./LanguageWheel";

describe("first-run language", () => {
  it("shows every language at once and continues with the selected one", async () => {
    const onChange = vi.fn();
    const onContinue = vi.fn();
    render(() => <LanguageWheel value="en" onChange={onChange} onContinue={onContinue} />);
    expect(screen.getAllByRole("button", { pressed: false })).toHaveLength(16);
    expect(document.querySelectorAll(".first-run-language-option")).toHaveLength(
      LANGUAGE_OPTIONS.length,
    );
    await fireEvent.keyDown(screen.getByRole("button", { name: /Deutsch/ }), { key: "Enter" });
    expect(onContinue).not.toHaveBeenCalled();
    await fireEvent.click(screen.getByRole("button", { name: /Deutsch/ }));
    expect(onChange).toHaveBeenCalledWith("de");
    await fireEvent.click(document.querySelector(".language-wheel-continue") as HTMLButtonElement);
    expect(onContinue).toHaveBeenCalledOnce();
  });
});
