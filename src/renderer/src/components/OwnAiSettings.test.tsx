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
  fireEvent.click(
    screen.getByRole("button", { name: "AI service (OpenAI, Claude, Gemini, DeepSeek…)" }),
  );
  const company = screen.getByLabelText("AI service") as HTMLSelectElement;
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
    fireEvent.change(screen.getByLabelText("AI service"), { target: { value: "" } });
    expect(screen.getByLabelText("Address")).toBeTruthy();
  });

  it("tests the key, offers the models in a drop-down, then saves with only the key", async () => {
    const three = ["model-a", "model-b", "model-c"];
    const ownAi = install({
      findModels: vi.fn(async () => three),
      testKey: vi.fn(async () => ({ result: "key-ok" as const, status: 200, models: three })),
    });
    await openCompanyForm();
    fireEvent.input(screen.getByLabelText("API key"), { target: { value: "sk-typed" } });
    fireEvent.click(screen.getByRole("button", { name: "Test key" }));
    await screen.findByText(/The key works \(3 models\)/);
    expect(ownAi.testKey).toHaveBeenCalledWith(
      expect.objectContaining({ preset: preset?.id, key: "sk-typed", model: undefined }),
    );
    // From a longer list nothing is chosen for the owner; they pick in the drop-down.
    expect(screen.queryByRole("button", { name: /^Remove / })).toBeNull();
    const pick = screen.getByLabelText("Choose a model") as HTMLSelectElement;
    expect([...pick.options].map((option) => option.value)).toEqual(
      expect.arrayContaining(["model-a", "model-b", "model-c"]),
    );
    fireEvent.change(pick, { target: { value: "model-a" } });
    fireEvent.change(pick, { target: { value: "model-c" } });
    expect([...pick.options].map((option) => option.value)).not.toContain("model-c");
    fireEvent.click(screen.getByRole("button", { name: "Remove model-a" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(ownAi.save).toHaveBeenCalledWith(
        expect.objectContaining({ preset: preset?.id, key: "sk-typed", models: ["model-c"] }),
      ),
    );
  });

  it("lets the owner type a model name when the company lists none", async () => {
    const ownAi = install();
    await openCompanyForm();
    // Nothing found yet: the box to type a name is shown straight away.
    const box = screen.getByLabelText("Type a model name…");
    fireEvent.input(box, { target: { value: "qwen-plus" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(screen.getByRole("button", { name: "Remove qwen-plus" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Test key" }));
    await waitFor(() =>
      expect(ownAi.testKey).toHaveBeenCalledWith(expect.objectContaining({ model: "qwen-plus" })),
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

describe("OwnAiSettings: paste only the key", () => {
  async function openForm() {
    render(() => <OwnAiSettings />);
    fireEvent.click(await screen.findByRole("button", { name: "Add your own AI" }));
    fireEvent.click(
      screen.getByRole("button", { name: "AI service (OpenAI, Claude, Gemini, DeepSeek…)" }),
    );
  }

  it("recognises the company from the key and finds its models without a button", async () => {
    const ownAi = install({ findModels: vi.fn(async () => ["llama-3.3-70b", "qwen3-32b"]) });
    await openForm();
    fireEvent.input(screen.getByLabelText("API key"), {
      target: { value: `gsk_${"a".repeat(52)}` },
    });
    expect((screen.getByLabelText("AI service") as HTMLSelectElement).value).toBe("groq");
    expect(screen.getByText("Recognised from the key: Groq.")).toBeTruthy();
    await waitFor(() =>
      expect(ownAi.findModels).toHaveBeenCalledWith(expect.objectContaining({ preset: "groq" })),
    );
    const pick = (await screen.findByLabelText("Choose a model")) as HTMLSelectElement;
    expect([...pick.options].map((option) => option.value)).toContain("qwen3-32b");
  });

  it("asks which company when many use the same key shape, and never guesses", async () => {
    const ownAi = install();
    await openForm();
    fireEvent.input(screen.getByLabelText("API key"), {
      target: { value: `sk-${"a".repeat(32)}` },
    });
    expect(screen.getByText("This key could be from:")).toBeTruthy();
    expect(ownAi.findModels).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "DeepSeek" }));
    expect((screen.getByLabelText("AI service") as HTMLSelectElement).value).toBe("deepseek");
    await waitFor(() =>
      expect(ownAi.findModels).toHaveBeenCalledWith(
        expect.objectContaining({ preset: "deepseek" }),
      ),
    );
  });

  it("drops the old company's models when the company changes", async () => {
    install({ findModels: vi.fn(async () => ["model-x"]) });
    await openForm();
    fireEvent.change(screen.getByLabelText("AI service"), { target: { value: "openrouter" } });
    // OpenRouter's list is public: found at once, and a single model is chosen.
    await screen.findByRole("button", { name: "Remove model-x" });
    fireEvent.change(screen.getByLabelText("AI service"), { target: { value: "groq" } });
    expect(screen.queryByRole("button", { name: "Remove model-x" })).toBeNull();
  });
});

describe("keyCheckText", () => {
  it("names the status only for an unknown error", () => {
    expect(keyCheckText({ result: "other", status: 503, models: [] })).toMatch(/503/);
    expect(keyCheckText({ result: "wrong-key", status: 401, models: [] })).toMatch(
      /^This key was not accepted.*\(401\)$/,
    );
    expect(keyCheckText({ result: "other", status: 503, models: [] })).not.toMatch(/\(503\)/);
  });
});
