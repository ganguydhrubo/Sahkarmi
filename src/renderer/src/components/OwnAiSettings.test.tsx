import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { OwnAiConnection, OwnAiDesktopApi } from "../../../shared/ipc";
import { OWN_AI_PRESETS } from "../../../shared/own-ai-presets";
import { keyCheckText, OwnAiSettings } from "./OwnAiSettings";

const preset = OWN_AI_PRESETS.find((item) => item.api === "openai");
if (!preset) throw new Error("no OpenAI-style preset");

function install(overrides: Partial<OwnAiDesktopApi> = {}) {
  const saved: OwnAiConnection = {
    id: "c1",
    name: preset?.label ?? "",
    kind: "openai-compatible",
    baseUrl: preset?.baseUrl ?? "",
    models: ["model-a"],
    hasKey: true,
    providerId: "sahkarmi-c1",
    createdAt: "2026-12-10T00:00:00.000Z",
    preset: preset?.id,
  };
  const ownAi: OwnAiDesktopApi = {
    list: vi.fn(async () => []),
    save: vi.fn(async () => [saved]),
    remove: vi.fn(async () => []),
    findModels: vi.fn(async () => ["model-a"]),
    detect: vi.fn(async () => []),
    testKey: vi.fn(async () => ({ result: "key-ok" as const, status: 200, models: ["model-a"] })),
    ...overrides,
  };
  Object.defineProperty(window, "sahkarmi", {
    value: { ownAi },
    configurable: true,
    writable: true,
  });
  return ownAi;
}

afterEach(() => {
  vi.restoreAllMocks();
});

async function openCompanyForm() {
  render(() => <OwnAiSettings />);
  fireEvent.click(await screen.findByRole("button", { name: "Add your own AI" }));
  fireEvent.click(screen.getByRole("button", { name: "Other service (OpenAI-compatible)" }));
  const company = screen.getByLabelText("Company") as HTMLSelectElement;
  fireEvent.change(company, { target: { value: preset?.id } });
}

describe("OwnAiSettings company presets", () => {
  it("picking a company hides the address, fills the name and shows where to get a key", async () => {
    install();
    await openCompanyForm();
    expect(screen.queryByLabelText("Address")).toBeNull();
    expect((screen.getByLabelText("Name (optional)") as HTMLInputElement).value).toBe(
      preset?.label,
    );
    expect(screen.getByText(preset?.docs ?? "")).toBeTruthy();
    // Back to "Other": the address box returns.
    fireEvent.change(screen.getByLabelText("Company"), { target: { value: "" } });
    expect(screen.getByLabelText("Address")).toBeTruthy();
  });

  it("tests the key and fills the models it found, then saves with only the key", async () => {
    const ownAi = install();
    await openCompanyForm();
    fireEvent.input(screen.getByLabelText("API key"), { target: { value: "sk-typed" } });
    fireEvent.click(screen.getByRole("button", { name: "Test key" }));
    await screen.findByText(/The key works \(1 models\)/);
    expect(ownAi.testKey).toHaveBeenCalledWith(
      expect.objectContaining({ preset: preset?.id, key: "sk-typed", model: undefined }),
    );
    expect((screen.getByLabelText("Model names (one per line)") as HTMLTextAreaElement).value).toBe(
      "model-a",
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(ownAi.save).toHaveBeenCalledWith(
        expect.objectContaining({ preset: preset?.id, key: "sk-typed", models: ["model-a"] }),
      ),
    );
  });

  it("shows a refused key as an error in plain words", async () => {
    install({
      testKey: vi.fn(async () => ({ result: "no-credit" as const, status: 402, models: [] })),
    });
    await openCompanyForm();
    fireEvent.click(screen.getByRole("button", { name: "Test key" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/no credit/);
  });
});

describe("keyCheckText", () => {
  it("names the status only for an unknown error", () => {
    expect(keyCheckText({ result: "other", status: 503, models: [] })).toMatch(/503/);
    expect(keyCheckText({ result: "wrong-key", status: 401, models: [] })).toMatch(/Wrong key/);
  });
});
