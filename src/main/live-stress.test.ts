import { describe, expect, it } from "vitest";
import type { ApprovalRequest } from "../shared/ipc";
import { RealtimeSession, type SocketLike } from "./realtime-session";
import { ScreenWatch } from "./screen-watch";
import { pickVoiceApproval } from "./voice-approval";

/** Load and stability for Hands-on Live's main-process parts: big volumes, no leaks, no overlap. */
describe("Hands-on Live under load", () => {
  it("relays an hour of microphone chunks and thousands of model messages without loss", async () => {
    let sent = 0;
    let sentBytes = 0;
    const socket: SocketLike = {
      send: (data) => {
        sent += 1;
        sentBytes += data.length;
      },
      close: () => undefined,
      onopen: null,
      onmessage: null,
      onclose: null,
      onerror: null,
    };
    let audio = 0;
    let transcripts = 0;
    const session = new RealtimeSession({
      provider: "gemini",
      apiKey: "k",
      model: "m",
      instructions: "",
      socket: () => socket,
      events: {
        onState: () => undefined,
        onAudio: () => {
          audio += 1;
        },
        onInterrupted: () => undefined,
        onTranscript: () => {
          transcripts += 1;
        },
        onTask: async () => "ok",
      },
    });
    session.start();
    socket.onopen?.();
    socket.onmessage?.({ data: JSON.stringify({ setupComplete: {} }) });
    await new Promise((resolve) => setTimeout(resolve, 0));
    // One hour at 0.128 s a chunk (16 kHz, 2,048 samples).
    const chunk = Buffer.alloc(4_096).toString("base64");
    const hour = Math.round(3_600 / 0.128);
    const started = performance.now();
    for (let i = 0; i < hour; i += 1) session.sendAudio(chunk);
    for (let i = 0; i < 5_000; i += 1) {
      socket.onmessage?.({
        data: JSON.stringify({
          serverContent: {
            modelTurn: {
              parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: "AAAA" } }],
            },
            outputTranscription: { text: "word " },
          },
        }),
      });
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
    const elapsed = performance.now() - started;
    expect(session.stats()).toEqual({ audioChunks: hour, audioDropped: 0, frames: 0 });
    expect(sent).toBe(1 + hour);
    expect(sentBytes).toBeGreaterThan(hour * 5_000);
    expect(audio).toBe(5_000);
    expect(transcripts).toBe(5_000);
    // Far faster than real time: the relay is never the bottleneck.
    expect(elapsed).toBeLessThan(20_000);
    session.stop();
  }, 60_000);

  it("keeps up with thousands of screen changes, never reads two at once, and lets go when stopped", async () => {
    let shade = 0;
    let reading = 0;
    let most = 0;
    let reads = 0;
    let now = 0;
    const watch = new ScreenWatch({
      intervalMs: 3_600_000,
      frameWidth: 1280,
      now: () => now,
      displaySize: () => ({ width: 1920, height: 1080 }),
      capture: async () =>
        ({
          resize: () => ({ toBitmap: () => Buffer.alloc(32 * 18 * 4, shade) }),
          toJPEG: () => Buffer.alloc(40_000, shade),
          isEmpty: () => false,
        }) as unknown as Electron.NativeImage,
      readText: async () => {
        reading += 1;
        most = Math.max(most, reading);
        reads += 1;
        await Promise.resolve();
        reading -= 1;
        return [`screen ${shade}`];
      },
    });
    watch.start();
    let frames = 0;
    for (let i = 0; i < 3_000; i += 1) {
      shade = i % 2 === 0 ? 30 : 200;
      now += 1_000;
      await watch.look();
      if (watch.takeFrame()) frames += 1;
      watch.takeText();
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
    // The start-up look may still be running when the first one comes in; it is not doubled.
    expect(watch.status().looks).toBeGreaterThanOrEqual(3_000);
    // Every change is a new frame; reading is throttled (2.5 s) and never overlaps.
    expect(frames).toBeGreaterThanOrEqual(2_999);
    expect(most).toBe(1);
    expect(reads).toBeGreaterThan(500);
    expect(reads).toBeLessThan(1_300);
    watch.stop();
    expect(watch.takeFrame()).toBeNull();
    expect(watch.takeText()).toBeNull();
  }, 60_000);

  it("binds a voice answer among 50,000 requests quickly", () => {
    const start = Date.UTC(2026, 11, 17);
    const approvals = Array.from({ length: 50_000 }, (_, i) => ({
      id: `a${i}`,
      botId: i === 49_999 ? "maya" : `bot${i % 40}`,
      title: "",
      details: "",
      category: "other",
      // A kind of step a voice may allow; without one the card takes a click.
      permissionCategory: "file_modify",
      amount: null,
      status: "pending",
      createdAt: new Date(start + 1_000 + (i % 1_000)).toISOString(),
      decidedAt: null,
      note: null,
    })) as ApprovalRequest[];
    const t = performance.now();
    const pick = pickVoiceApproval(
      approvals,
      { id: "s", botId: "maya", startedAt: start },
      "s",
      start + 10_000,
    );
    expect(performance.now() - t).toBeLessThan(500);
    expect(pick).toEqual({ approval: expect.objectContaining({ id: "a49999" }) });
  });
});
