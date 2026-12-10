import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BrowserProfileState, SecureInputRequest } from "../../../shared/ipc";
import { SecureInputCard } from "./SecureInputCard";

function request(signedIn: boolean): SecureInputRequest {
  return {
    id: "s1",
    botId: "asha",
    kind: "password",
    label: "Rediffmail password",
    origin: "https://www.rediff.com",
    tabId: "tab-1",
    createdAt: new Date(0).toISOString(),
    vaultMatches: [
      {
        id: "v1",
        label: "Rediff",
        usernameHint: "as•••",
        ...(signedIn ? { signedInBy: { botId: "wei", name: "Wei" } } : {}),
      },
    ],
  };
}

let state: BrowserProfileState;
const profiles = {
  list: vi.fn(async () => state),
  save: vi.fn(async (input: { name: string }) => {
    state = {
      ...state,
      profiles: [
        ...state.profiles,
        { id: "p-new", name: input.name, colour: "#f60", createdAt: "" },
      ],
    };
    return state;
  }),
  remove: vi.fn(),
  assign: vi.fn(async (botId: string, profileId: string | null) => {
    state = { ...state, members: { ...state.members, [botId]: profileId ?? "" } };
    return state;
  }),
};

function card(signedIn: boolean) {
  const fill = vi.fn(async () => undefined);
  render(() => (
    <SecureInputCard
      request={request(signedIn)}
      botName="Asha"
      onSubmit={vi.fn(async () => undefined)}
      onTakeOver={vi.fn()}
      onDismiss={vi.fn()}
      onFillFromVault={fill}
    />
  ));
  return fill;
}

const question = /Wei is already signed in to rediff\.com with this account/;

beforeEach(() => {
  state = { profiles: [], members: {} };
  for (const fn of Object.values(profiles)) fn.mockClear();
  window.sahkarmi = {
    browser: { preview: async () => null },
    browserProfiles: profiles,
  } as unknown as typeof window.sahkarmi;
});
afterEach(() => vi.restoreAllMocks());

describe("the shared-account question (new-1)", () => {
  it("fills straight away when no other coworker used the login", async () => {
    const fill = card(false);
    await fireEvent.click(screen.getByRole("button", { name: /Fill: Rediff/ }));
    await waitFor(() => expect(fill).toHaveBeenCalledWith("s1", "v1"));
    expect(screen.queryByText(question)).toBeNull();
  });

  it("asks, and Yes puts both in one new browser profile before filling", async () => {
    const fill = card(true);
    await fireEvent.click(screen.getByRole("button", { name: /Fill: Rediff/ }));
    expect(await screen.findByText(question)).toBeInTheDocument();
    expect(fill).not.toHaveBeenCalled();
    await fireEvent.click(screen.getByRole("button", { name: "Yes, share one profile" }));
    await waitFor(() => expect(fill).toHaveBeenCalledWith("s1", "v1"));
    expect(profiles.save).toHaveBeenCalledWith({ name: "rediff.com (shared)" });
    expect(state.members).toEqual({ wei: "p-new", asha: "p-new" });
  });

  it("joins the other coworker's existing profile instead of making one", async () => {
    state = {
      profiles: [{ id: "p-wei", name: "Office", colour: "#00f", createdAt: "" }],
      members: { wei: "p-wei" },
    };
    const fill = card(true);
    await fireEvent.click(screen.getByRole("button", { name: /Fill: Rediff/ }));
    await fireEvent.click(await screen.findByRole("button", { name: "Yes, share one profile" }));
    await waitFor(() => expect(fill).toHaveBeenCalled());
    expect(profiles.save).not.toHaveBeenCalled();
    expect(state.members).toEqual({ wei: "p-wei", asha: "p-wei" });
  });

  it("No signs in as today and changes no profile", async () => {
    const fill = card(true);
    await fireEvent.click(screen.getByRole("button", { name: /Fill: Rediff/ }));
    await fireEvent.click(await screen.findByRole("button", { name: "No, sign in separately" }));
    await waitFor(() => expect(fill).toHaveBeenCalledWith("s1", "v1"));
    expect(profiles.save).not.toHaveBeenCalled();
    expect(profiles.assign).not.toHaveBeenCalled();
  });

  it("does not ask when both already share a profile", async () => {
    state = {
      profiles: [{ id: "p1", name: "Shared", colour: "#00f", createdAt: "" }],
      members: { wei: "p1", asha: "p1" },
    };
    const fill = card(true);
    await fireEvent.click(screen.getByRole("button", { name: /Fill: Rediff/ }));
    await waitFor(() => expect(fill).toHaveBeenCalled());
    expect(screen.queryByText(question)).toBeNull();
  });
});
