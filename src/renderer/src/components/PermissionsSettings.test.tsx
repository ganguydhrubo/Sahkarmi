import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { PermissionPolicyState } from "../../../shared/ipc";
import { PermissionsSettings } from "./PermissionsSettings";

describe("How much should coworkers ask? (A11 G2)", () => {
  it("shows Balanced for an existing setup and saves the person's choice", async () => {
    let state: PermissionPolicyState = {
      levels: {} as PermissionPolicyState["levels"],
      grants: [],
      autoMode: false,
    };
    const setAskStyle = vi.fn(async (style: "least" | "balanced" | "every") => {
      state = { ...state, askStyle: style };
      return state;
    });
    window.sahkarmi = {
      ...window.sahkarmi,
      permissions: {
        ...window.sahkarmi?.permissions,
        get: vi.fn(async () => state),
        setAskStyle,
      },
    } as unknown as typeof window.sahkarmi;
    render(() => <PermissionsSettings bots={[]} />);
    const select = (await screen.findByRole("combobox", {
      name: /How much should coworkers ask/,
    })) as HTMLSelectElement;
    expect(select.value).toBe("balanced");
    fireEvent.change(select, { target: { value: "least" } });
    await waitFor(() => expect(setAskStyle).toHaveBeenCalledWith("least"));
  });
});
