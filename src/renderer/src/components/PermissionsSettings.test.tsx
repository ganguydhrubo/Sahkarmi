import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { PermissionPolicyState, Protection } from "../../../shared/ipc";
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

  it("offers more protection, all off, and no fence where there is none", async () => {
    const state = {
      ...{ levels: {} as PermissionPolicyState["levels"], grants: [], autoMode: false },
      protections: [] as Protection[],
    };
    const setProtection = vi.fn(async (which: Protection) => ({ ...state, protections: [which] }));
    window.sahkarmi = {
      ...window.sahkarmi,
      permissions: { get: vi.fn(async () => state), setProtection },
    } as unknown as typeof window.sahkarmi;
    document.documentElement.dataset.platform = "win32";
    render(() => <PermissionsSettings bots={[]} />);
    await screen.findByText("More protection (optional)");
    const install = screen.getByRole("checkbox", { name: /installing/, hidden: true });
    expect(install).not.toBeChecked();
    expect(screen.queryByRole("checkbox", { name: /Fence/, hidden: true })).toBeNull();
    fireEvent.click(install);
    await waitFor(() => expect(setProtection).toHaveBeenCalledWith("install-all", true));
    await waitFor(() => expect(install).toBeChecked());
  });
});
