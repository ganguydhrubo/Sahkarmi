import { describe, expect, it } from "vitest";
import { detectRealtimeModel, rankModels, versionOf } from "./realtime-models";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("realtime model detection (never a model name written into the app)", () => {
  it("reads versions without mistaking a snapshot date for a version", () => {
    expect(versionOf("gemini-3.8-live")).toEqual([3, 8]);
    expect(versionOf("gpt-realtime-2025-08-28")).toEqual([0]);
    expect(versionOf("gemini-2.5-flash-native-audio-preview-12-2025")).toEqual([2, 5]);
    expect(
      rankModels(["gpt-realtime", "gpt-realtime-2.1-mini", "gpt-realtime-2.1", "gpt-realtime-2"]),
    ).toEqual(["gpt-realtime-2.1", "gpt-realtime-2.1-mini", "gpt-realtime-2", "gpt-realtime"]);
  });

  it("Gemini: picks the newest model that supports live sessions, from the key's own list", async () => {
    const seen: string[] = [];
    const choice = await detectRealtimeModel("gemini", "k", {
      fetch: async (url, init) => {
        seen.push(`${url} ${JSON.stringify(init?.headers)}`);
        return json({
          models: [
            { name: "models/gemini-3-pro", supportedGenerationMethods: ["generateContent"] },
            {
              name: "models/gemini-2.5-flash-native-audio-preview-12-2025",
              supportedGenerationMethods: ["bidiGenerateContent"],
            },
            { name: "models/gemini-3.8-live", supportedGenerationMethods: ["bidiGenerateContent"] },
          ],
        });
      },
    });
    expect(choice).toEqual({ model: "gemini-3.8-live" });
    // The key goes in a header, never in the address.
    expect(seen[0]).not.toContain("key=k");
    expect(seen[0]).toContain("x-goog-api-key");
  });

  it("OpenAI: skips shut-down and retiring models when a lasting one exists, and finds a transcriber", async () => {
    const now = Date.UTC(2026, 11, 17);
    const choice = await detectRealtimeModel("openai", "sk", {
      now,
      fetch: async () =>
        json({
          data: [
            { id: "gpt-realtime", shutdown_date: Date.UTC(2027, 0, 20) / 1_000 },
            { id: "gpt-realtime-2", shutdown_date: Date.UTC(2027, 5, 1) / 1_000 },
            { id: "gpt-realtime-2.1" },
            { id: "gpt-realtime-2.1-mini" },
            { id: "gpt-4o-realtime-preview", shutdown_date: Date.UTC(2026, 0, 1) / 1_000 },
            { id: "gpt-4o-mini-transcribe", shutdown_date: Date.UTC(2027, 0, 20) / 1_000 },
            { id: "gpt-transcribe-2" },
          ],
        }),
    });
    expect(choice).toEqual({ model: "gpt-realtime-2.1", transcribeModel: "gpt-transcribe-2" });
  });

  it("says plainly when the key offers no live model or the provider refuses", async () => {
    await expect(
      detectRealtimeModel("openai", "sk", { fetch: async () => json({ data: [{ id: "gpt-5" }] }) }),
    ).rejects.toThrow("no realtime model");
    await expect(
      detectRealtimeModel("gemini", "k", { fetch: async () => json({}, 403) }),
    ).rejects.toThrow("(403)");
  });
});
