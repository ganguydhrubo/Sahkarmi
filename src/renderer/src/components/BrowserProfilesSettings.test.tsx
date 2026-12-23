import { render, screen } from "@solidjs/testing-library";
import { expect, it } from "vitest";
import type { BotProfile } from "../data";
import { BrowserProfilesSettings } from "./BrowserProfilesSettings";

it("says when the owner put coworkers of two workspaces in one sign-in profile (A19)", async () => {
  const profiles = ["one", "two"].map((id) => ({ id, name: id, colour: "#2563EB", createdAt: "" }));
  const state = { profiles, members: { a: "one", b: "one", c: "two" } };
  window.sahkarmi = {
    browserProfiles: { get: async () => state, list: async () => state },
  } as never;
  const bots = ["a", "b", "c"].map((id) => ({
    ...{ id, name: id, role: "", workspaceId: id === "b" ? "bakery" : "home" },
  })) as BotProfile[];
  render(() => <BrowserProfilesSettings bots={bots} />);
  expect(await screen.findAllByText(/more than one workspace/)).toHaveLength(1);
});
