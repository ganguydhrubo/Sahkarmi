import { describe, expect, it, vi } from "vitest";
import { RealtimeSession, type SocketLike } from "./realtime-session";

function fakeSocket() {
  const sent: Record<string, unknown>[] = [];
  const socket: SocketLike & { sent: typeof sent; url: string; protocols?: string[] } = {
    sent,
    url: "",
    send: (data) => sent.push(JSON.parse(data)),
    close: vi.fn(),
    onopen: null,
    onmessage: null,
    onclose: null,
    onerror: null,
  };
  return socket;
}

function events() {
  return {
    onState: vi.fn(),
    onAudio: vi.fn(),
    onInterrupted: vi.fn(),
    onTranscript: vi.fn(),
    onTask: vi.fn(async (task: string) => `Done: ${task}`),
  };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("Hands-on Live realtime (owner's own key)", () => {
  it("Gemini Live: sets up with the do_task tool, streams audio and screen video, plays speech and hands tasks to the coworker", async () => {
    const socket = fakeSocket();
    const on = events();
    const session = new RealtimeSession({
      provider: "gemini",
      apiKey: "k",
      model: "gemini-3.8-live",
      instructions: "Be brief.",
      events: on,
      socket: (url) => Object.assign(socket, { url }),
    });
    session.start();
    expect(socket.url).toContain("BidiGenerateContent?key=k");
    socket.onopen?.();
    const setup = socket.sent[0]?.setup as Record<string, unknown>;
    expect(setup.model).toBe("models/gemini-3.8-live");
    expect(JSON.stringify(setup.tools)).toContain("do_task");
    session.sendAudio("AAAA");
    expect(socket.sent).toHaveLength(1); // nothing before the session is live
    socket.onmessage?.({ data: JSON.stringify({ setupComplete: {} }) });
    await tick();
    expect(on.onState).toHaveBeenLastCalledWith("live");
    session.sendAudio("AAAA");
    expect(session.sendFrame("JPEG")).toBe(true);
    expect(socket.sent.slice(1)).toEqual([
      { realtimeInput: { audio: { mimeType: "audio/pcm;rate=16000", data: "AAAA" } } },
      { realtimeInput: { video: { mimeType: "image/jpeg", data: "JPEG" } } },
    ]);
    socket.onmessage?.({
      data: JSON.stringify({
        serverContent: {
          modelTurn: {
            parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: "SPEECH" } }],
          },
          outputTranscription: { text: "Excel is open." },
        },
      }),
    });
    socket.onmessage?.({ data: JSON.stringify({ serverContent: { interrupted: true } }) });
    socket.onmessage?.({
      data: JSON.stringify({
        toolCall: { functionCalls: [{ id: "c1", name: "do_task", args: { task: "Sort by Q2" } }] },
      }),
    });
    await tick();
    expect(on.onAudio).toHaveBeenCalledWith("SPEECH", 24_000);
    expect(on.onTranscript).toHaveBeenCalledWith("model", "Excel is open.", false);
    expect(on.onInterrupted).toHaveBeenCalled();
    expect(on.onTask).toHaveBeenCalledWith("Sort by Q2");
    expect(socket.sent.at(-1)).toEqual({
      toolResponse: {
        functionResponses: [
          { id: "c1", name: "do_task", response: { result: "Done: Sort by Q2" } },
        ],
      },
    });
    session.stop();
    expect(socket.close).toHaveBeenCalled();
  });

  it("OpenAI Realtime: authenticates by subprotocol, sends screen images at most every few seconds and answers tool calls", async () => {
    const socket = fakeSocket();
    const on = events();
    const session = new RealtimeSession({
      provider: "openai",
      apiKey: "sk-test",
      model: "gpt-realtime-2.1",
      transcribeModel: "gpt-transcribe-2",
      instructions: "Be brief.",
      events: on,
      socket: (url, protocols) => Object.assign(socket, { url, protocols }),
    });
    session.start();
    expect(socket.url).toContain("api.openai.com/v1/realtime?model=gpt-realtime-2.1");
    expect(socket.protocols).toEqual(["realtime", "openai-insecure-api-key.sk-test"]);
    socket.onopen?.();
    expect(socket.sent[0]?.type).toBe("session.update");
    expect(JSON.stringify(socket.sent[0])).toContain("gpt-transcribe-2");
    socket.onmessage?.({ data: JSON.stringify({ type: "session.updated" }) });
    await tick();
    expect(session.inputRate).toBe(24_000);
    session.sendAudio("PCM");
    expect(session.sendFrame("J1", 10_000)).toBe(true);
    expect(session.sendFrame("J2", 11_000)).toBe(false);
    expect(session.sendFrame("J3", 15_000)).toBe(true);
    socket.onmessage?.({ data: JSON.stringify({ type: "input_audio_buffer.speech_started" }) });
    socket.onmessage?.({
      data: JSON.stringify({
        type: "response.function_call_arguments.done",
        call_id: "x",
        name: "do_task",
        arguments: JSON.stringify({ task: "Open Notepad" }),
      }),
    });
    await tick();
    expect(on.onInterrupted).toHaveBeenCalled();
    expect(on.onTask).toHaveBeenCalledWith("Open Notepad");
    expect(socket.sent.slice(-2)).toEqual([
      {
        type: "conversation.item.create",
        item: { type: "function_call_output", call_id: "x", output: "Done: Open Notepad" },
      },
      { type: "response.create" },
    ]);
  });
});
