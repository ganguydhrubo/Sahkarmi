/**
 * Hands-on Live with a provider's own realtime model, using the owner's own key ("Your own AI"):
 * Google Gemini Live or OpenAI Realtime. The session runs in the main process (the key never
 * reaches the page): the owner's microphone streams in continuously, the screen streams in as
 * it changes (Gemini as live video, OpenAI as images), and the model talks back as it hears and
 * sees. For anything that needs doing on the computer the model hands a task to the coworker
 * (`do_task`), which then works with Sahkarmi's normal tools and permissions.
 */

export type RealtimeProvider = "gemini" | "openai";
export type RealtimeState = "connecting" | "live" | "closed" | "error";

export interface RealtimeEvents {
  onState(state: RealtimeState, detail?: string): void;
  /** Model speech: 16-bit mono PCM, base64, at `rate` Hz. */
  onAudio(pcm16: string, rate: number): void;
  /** The owner started talking over the model: stop its audio now. */
  onInterrupted(): void;
  onTranscript(role: "owner" | "model", text: string, final: boolean): void;
  /** The model hands a task to the coworker; the reply goes back to the model. */
  onTask(task: string): Promise<string>;
}

/** The part of a WebSocket the session uses (tests pass a fake). */
export interface SocketLike {
  send(data: string): void;
  close(): void;
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: { code?: number; reason?: string }) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export type SocketFactory = (url: string, protocols?: string[]) => SocketLike;

export interface RealtimeOptions {
  provider: RealtimeProvider;
  apiKey: string;
  /** Found with the owner's key (realtime-models.ts); never a name written into the app. */
  model: string;
  /** OpenAI: the model that writes down what the owner says; none means no owner transcript. */
  transcribeModel?: string;
  instructions: string;
  events: RealtimeEvents;
  socket?: SocketFactory;
  /** Development tests only: a local stand-in for the provider's address. */
  endpoint?: string;
}

/** Microphone sample rate each provider expects. */
export const REALTIME_INPUT_RATE: Record<RealtimeProvider, number> = {
  gemini: 16_000,
  openai: 24_000,
};

const DO_TASK_DESCRIPTION =
  "Hand a task to the coworker, who can see and use this computer and its browser. Use it for anything that needs clicking, typing, opening apps, files or websites. Describe the task in one or two clear sentences.";

const defaultSocket: SocketFactory = (url, protocols) =>
  new WebSocket(url, protocols) as unknown as SocketLike;

function textOf(data: unknown): string {
  if (typeof data === "string") return data;
  if (data instanceof ArrayBuffer) return new TextDecoder().decode(data);
  if (ArrayBuffer.isView(data)) return new TextDecoder().decode(data);
  return String(data);
}

export class RealtimeSession {
  readonly #options: RealtimeOptions;
  #socket: SocketLike | null = null;
  #live = false;
  /** OpenAI: frames are images in the conversation, so they are sent at most this often. */
  #lastFrameAt = 0;
  /** What went to the provider, for Live's status (streaming health). */
  #stats = { audioChunks: 0, audioDropped: 0, frames: 0 };

  stats(): { audioChunks: number; audioDropped: number; frames: number } {
    return { ...this.#stats };
  }

  constructor(options: RealtimeOptions) {
    this.#options = options;
  }

  get inputRate(): number {
    return REALTIME_INPUT_RATE[this.#options.provider];
  }

  start(): void {
    const { provider, apiKey } = this.#options;
    const model = this.#options.model;
    const factory = this.#options.socket ?? defaultSocket;
    this.#options.events.onState("connecting");
    const endpoint = this.#options.endpoint;
    const socket =
      provider === "gemini"
        ? factory(
            `${endpoint ?? "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent"}?key=${encodeURIComponent(apiKey)}`,
          )
        : factory(
            `${endpoint ?? "wss://api.openai.com/v1/realtime"}?model=${encodeURIComponent(model)}`,
            ["realtime", `openai-insecure-api-key.${apiKey}`],
          );
    this.#socket = socket;
    socket.onopen = () => this.#setup(model);
    socket.onmessage = (event) => void this.#receive(textOf(event.data));
    socket.onerror = () => this.#options.events.onState("error", "The connection failed.");
    socket.onclose = (event) => {
      this.#live = false;
      this.#socket = null;
      const reason =
        event.reason || (event.code && event.code !== 1000 ? `code ${event.code}` : "");
      this.#options.events.onState("closed", reason || undefined);
    };
  }

  #send(message: unknown): void {
    this.#socket?.send(JSON.stringify(message));
  }

  #setup(model: string): void {
    const { instructions } = this.#options;
    if (this.#options.provider === "gemini") {
      this.#send({
        setup: {
          model: `models/${model.replace(/^models\//, "")}`,
          generationConfig: { responseModalities: ["AUDIO"] },
          systemInstruction: { parts: [{ text: instructions }] },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [
            {
              functionDeclarations: [
                {
                  name: "do_task",
                  description: DO_TASK_DESCRIPTION,
                  parameters: {
                    type: "OBJECT",
                    properties: { task: { type: "STRING" } },
                    required: ["task"],
                  },
                },
              ],
            },
          ],
        },
      });
      return;
    }
    this.#send({
      type: "session.update",
      session: {
        type: "realtime",
        instructions,
        output_modalities: ["audio"],
        audio: {
          input: {
            format: { type: "audio/pcm", rate: 24_000 },
            turn_detection: { type: "server_vad" },
            ...(this.#options.transcribeModel
              ? { transcription: { model: this.#options.transcribeModel } }
              : {}),
          },
          output: { format: { type: "audio/pcm", rate: 24_000 } },
        },
        tools: [
          {
            type: "function",
            name: "do_task",
            description: DO_TASK_DESCRIPTION,
            parameters: {
              type: "object",
              properties: { task: { type: "string" } },
              required: ["task"],
            },
          },
        ],
      },
    });
  }

  async #receive(raw: string): Promise<void> {
    let message: Record<string, unknown>;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    if (this.#options.provider === "gemini") await this.#gemini(message);
    else await this.#openai(message);
  }

  async #gemini(message: Record<string, unknown>): Promise<void> {
    const events = this.#options.events;
    if (message.setupComplete) {
      this.#live = true;
      events.onState("live");
    }
    const content = message.serverContent as Record<string, unknown> | undefined;
    if (content) {
      if (content.interrupted) events.onInterrupted();
      const parts = (content.modelTurn as { parts?: unknown[] } | undefined)?.parts ?? [];
      for (const part of parts as Array<{ inlineData?: { mimeType?: string; data?: string } }>) {
        const data = part.inlineData?.data;
        if (!data) continue;
        const rate = Number(/rate=(\d+)/.exec(part.inlineData?.mimeType ?? "")?.[1] ?? 24_000);
        events.onAudio(data, rate);
      }
      const said = (content.outputTranscription as { text?: string } | undefined)?.text;
      if (said) events.onTranscript("model", said, false);
      const heard = (content.inputTranscription as { text?: string } | undefined)?.text;
      if (heard) events.onTranscript("owner", heard, false);
      if (content.turnComplete) events.onTranscript("model", "", true);
    }
    const calls = (message.toolCall as { functionCalls?: unknown[] } | undefined)?.functionCalls;
    if (Array.isArray(calls)) {
      const responses = [];
      for (const call of calls as Array<{ id?: string; name?: string; args?: { task?: string } }>) {
        const result =
          call.name === "do_task" && call.args?.task
            ? await events.onTask(call.args.task).catch((error) => `Failed: ${String(error)}`)
            : "Unknown tool.";
        responses.push({ id: call.id, name: call.name, response: { result } });
      }
      this.#send({ toolResponse: { functionResponses: responses } });
    }
    if (message.error) {
      events.onState("error", JSON.stringify(message.error).slice(0, 300));
    }
  }

  async #openai(message: Record<string, unknown>): Promise<void> {
    const events = this.#options.events;
    switch (message.type) {
      case "session.created":
      case "session.updated":
        if (!this.#live) {
          this.#live = true;
          events.onState("live");
        }
        return;
      case "response.output_audio.delta":
        if (typeof message.delta === "string") events.onAudio(message.delta, 24_000);
        return;
      case "response.output_audio_transcript.delta":
        if (typeof message.delta === "string") events.onTranscript("model", message.delta, false);
        return;
      case "response.output_audio_transcript.done":
        events.onTranscript("model", "", true);
        return;
      case "conversation.item.input_audio_transcription.completed":
        if (typeof message.transcript === "string") {
          events.onTranscript("owner", message.transcript, true);
        }
        return;
      case "input_audio_buffer.speech_started":
        events.onInterrupted();
        return;
      case "response.function_call_arguments.done": {
        let task = "";
        try {
          task = String(JSON.parse(String(message.arguments ?? "{}")).task ?? "");
        } catch {
          task = "";
        }
        const result =
          message.name === "do_task" && task
            ? await events.onTask(task).catch((error) => `Failed: ${String(error)}`)
            : "Unknown tool.";
        this.#send({
          type: "conversation.item.create",
          item: { type: "function_call_output", call_id: message.call_id, output: result },
        });
        this.#send({ type: "response.create" });
        return;
      }
      case "error":
        events.onState("error", JSON.stringify(message.error ?? message).slice(0, 300));
        return;
    }
  }

  /** The owner's microphone: 16-bit mono PCM, base64, at `inputRate`. */
  sendAudio(pcm16: string): void {
    if (!this.#live) {
      this.#stats.audioDropped += 1;
      return;
    }
    this.#stats.audioChunks += 1;
    if (this.#options.provider === "gemini") {
      this.#send({
        realtimeInput: { audio: { mimeType: `audio/pcm;rate=${this.inputRate}`, data: pcm16 } },
      });
    } else {
      this.#send({ type: "input_audio_buffer.append", audio: pcm16 });
    }
  }

  /**
   * The screen. Gemini takes it as live video (any rate up to about one frame a second);
   * OpenAI adds each as an image to the conversation, so at most one every few seconds.
   */
  sendFrame(jpeg: string, now = Date.now()): boolean {
    if (!this.#live) return false;
    if (this.#options.provider === "gemini") {
      this.#send({ realtimeInput: { video: { mimeType: "image/jpeg", data: jpeg } } });
      this.#stats.frames += 1;
      return true;
    }
    if (now - this.#lastFrameAt < 4_000) return false;
    this.#lastFrameAt = now;
    this.#stats.frames += 1;
    this.#send({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "user",
        content: [{ type: "input_image", image_url: `data:image/jpeg;base64,${jpeg}` }],
      },
    });
    return true;
  }

  sendText(text: string): void {
    if (!this.#live || !text.trim()) return;
    if (this.#options.provider === "gemini") {
      this.#send({ realtimeInput: { text } });
      return;
    }
    this.#send({
      type: "conversation.item.create",
      item: { type: "message", role: "user", content: [{ type: "input_text", text }] },
    });
    this.#send({ type: "response.create" });
  }

  stop(): void {
    this.#live = false;
    const socket = this.#socket;
    this.#socket = null;
    socket?.close();
  }
}

/** What the realtime model is told about its part in Hands-on Live. */
export function realtimeInstructions(coworker: string): string {
  return [
    `You are ${coworker}, the owner's coworker in Sahkarmi Hands-on Live. You hear the owner and see their screen as it changes.`,
    "Talk like a helpful colleague: short, natural, in the language the owner speaks.",
    "When you can see something useful on the screen, you may mention it briefly, but do not chatter.",
    "For anything that needs doing on the computer or in the browser, call do_task with a clear description. Never claim a task is done until you are told its result.",
    "If the owner says yes, no, stop or cancel about an approval or a running task, Sahkarmi handles it; just acknowledge in a few words.",
  ].join("\n");
}
