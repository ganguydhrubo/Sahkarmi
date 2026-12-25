import { render, screen } from "@solidjs/testing-library";
import { expect, it } from "vitest";
import type { UpdateStatus } from "../../../shared/ipc";
import { UpdateControl, UpdateFacts } from "./UpdateControl";
import { UPDATE_WORD_COUNT, UPDATE_WORDS } from "./update-words";

const STATUS: UpdateStatus = {
  phase: "error",
  currentVersion: "1.0.0",
  availableVersion: "1.2.0",
  progress: null,
  checkedAt: null,
  message: "raw english text",
};

it("has every line in 17 languages", () => {
  expect(Object.keys(UPDATE_WORDS)).toHaveLength(17);
  for (const [code, line] of Object.entries(UPDATE_WORDS))
    expect([code, line.split("|").length]).toEqual([code, UPDATE_WORD_COUNT]);
});

it("says why in plain words, not the raw text", () => {
  render(() => (
    <UpdateControl
      status={{ ...STATUS, failure: { where: "download", reason: "disk-full" } }}
      onAction={async () => undefined}
    />
  ));
  expect(screen.getByRole("status").textContent).toContain("too little free space");
  expect(screen.queryByText("raw english text")).toBeNull();
});

it("says in the app's language that the installer did not start, without the raw text (A20)", () => {
  render(() => (
    <UpdateControl
      status={{ ...STATUS, failure: { where: "install", reason: "install-did-not-start" } }}
      onAction={async () => undefined}
    />
  ));
  expect(screen.getByRole("status").textContent).toContain("The update was not installed.");
  expect(screen.queryByText("raw english text")).toBeNull();
});

it("shows where the copy came from and how the last try ended (A15 point 5)", () => {
  render(() => (
    <UpdateFacts
      status={{
        ...STATUS,
        origin: "scoop",
        lastTry: {
          version: "1.2.0",
          at: "2026-05-01T10:00:00.000Z",
          ok: false,
          reason: "installer-code",
          code: 7,
        },
      }}
    />
  ));
  expect(screen.getByText(/scoop update sahkarmi/)).toBeInTheDocument();
  expect(screen.getByText("Newest version for this PC: 1.2.0")).toBeInTheDocument();
  expect(screen.getByText(/It did not install: the installer stopped \(code 7\)/)).toBeVisible();
});

it("does not say that a copy updates itself when it cannot", () => {
  const facts = (phase: "idle" | "unsupported") =>
    render(() => <UpdateFacts status={{ ...STATUS, phase, origin: "installer" }} />);
  facts("unsupported");
  expect(screen.queryByText(/It updates itself/)).toBeNull();
  facts("idle");
  expect(screen.getByText(/It updates itself/)).toBeVisible();
});
