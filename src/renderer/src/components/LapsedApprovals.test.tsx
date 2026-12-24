import { fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it, vi } from "vitest";
import type { ApprovalRequest } from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { LAPSED_WORD_KEYS, LAPSED_WORDS, lapsedNote } from "../lapsed-words";
import { setLanguage } from "../preferences";
import { ApprovalCard } from "./ApprovalCard";
import LapsedApprovals, { lapsedApprovals } from "./LapsedApprovals";

const request = (id: string, more: Partial<ApprovalRequest> = {}): ApprovalRequest => ({
  ...{ id, botId: "riya", title: "Send the offer to Asha", details: "", category: "other" },
  ...{ amount: null, status: "expired", createdAt: new Date().toISOString() },
  ...{ decidedAt: new Date().toISOString(), note: null },
  ...more,
});

it("tells the owner once that a request ran out of time, and asks again in one press (A20)", () => {
  const onAskAgain = vi.fn();
  render(() => (
    <LapsedApprovals
      approvals={[request("one"), request("two", { title: "Pay the rent", status: "rejected" })]}
      bots={[{ id: "riya", name: "Riya" } as BotProfile]}
      onAskAgain={onAskAgain}
    />
  ));
  expect(
    screen.getByText("Not done, no answer came in time: Send the offer to Asha"),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Pay the rent/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Ask me again" }));
  expect(onAskAgain).toHaveBeenCalledWith("riya", expect.stringContaining("Send the offer"));
  expect(screen.queryByRole("list")).toBeNull();
});

it("keeps quiet about what was closed or is older than a day", () => {
  const old = request("old", { decidedAt: new Date(Date.now() - 2 * 86_400_000).toISOString() });
  expect(lapsedApprovals([old, request("closed"), request("new")], ["closed"])).toMatchObject([
    { id: "new" },
  ]);
});

it("has its words in 17 languages, each with the request in its place", () => {
  expect(Object.keys(LAPSED_WORDS)).toHaveLength(17);
  for (const [code, words] of Object.entries(LAPSED_WORDS)) {
    const parts = words.split("|");
    expect(parts, code).toHaveLength(LAPSED_WORD_KEYS.length);
    expect(
      parts.map((part) => part.includes("{what}")),
      code,
    ).toEqual([true, false, true]);
  }
});

it("says it in History in the app's language too, not in the service's English", () => {
  for (const code of Object.keys(LAPSED_WORDS)) {
    setLanguage(code as keyof typeof LAPSED_WORDS);
    expect(lapsedNote(), code).not.toMatch(/what|[:：]/);
  }
  setLanguage("bn");
  const note = "Expired: no decision before the deadline, so the action did not run.";
  render(() => (
    <ApprovalCard
      approval={request("one", { note })}
      bot={undefined}
      onDecide={vi.fn()}
      onOpenCoworker={vi.fn()}
    />
  ));
  expect(screen.getByText("করা হয়নি, সময়মতো উত্তর আসেনি")).toBeInTheDocument();
  expect(screen.queryByText(/no decision/)).toBeNull();
  setLanguage("en");
});
