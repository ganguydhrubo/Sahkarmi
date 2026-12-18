import { render, screen } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import type { ToolCallSummary } from "../../../shared/ipc";
import { ToolGroupCard } from "./ToolCallCard";

const step = (
  kind: ToolCallSummary["kind"],
  status: ToolCallSummary["status"],
): ToolCallSummary => ({
  name: "Step",
  kind,
  status,
  input: "",
  output: null,
});

describe("the work steps line (owner, 18 Dec)", () => {
  it("lists a kind once even when two step types read the same", () => {
    render(() => (
      <ToolGroupCard tools={[step("browser", "completed"), step("web", "completed")]} />
    ));
    expect(screen.getByText("2 web actions")).toBeInTheDocument();
  });

  it("says Failed only when the work ended on a failed step", () => {
    const { unmount } = render(() => (
      <ToolGroupCard tools={[step("command", "failed"), step("command", "completed")]} />
    ));
    expect(screen.queryByText("Failed")).toBeNull();
    expect(screen.getByText("1 did not work")).toBeInTheDocument();
    unmount();
    render(() => (
      <ToolGroupCard tools={[step("command", "completed"), step("command", "failed")]} />
    ));
    expect(screen.getByText("Failed")).toBeInTheDocument();
  });
});
