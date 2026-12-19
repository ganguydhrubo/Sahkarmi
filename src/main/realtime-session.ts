/**
 * Hands-on Live with a provider's own realtime model, using the owner's own key ("Your own AI"):
 * Google Gemini Live or OpenAI Realtime. The session runs in the main process (the key never
 * reaches the page): the owner's microphone streams in continuously, the screen streams in as
 * it changes (Gemini as live video, OpenAI as images), and the model talks back as it hears and
 * sees. For anything that needs doing on the computer the model hands a task to the coworker
 * (`do_task`), which then works with Sahkarmi's normal tools and permissions.
 */

import type { RealtimeAppTool } from "../shared/ipc";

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
  /**
   * A small direct action (look, show, click, type, key, scroll, stop), run through the same
   * desktop checks as any coworker step; the result says what happened and what the screen
   * now reads. Absent: only do_task is offered.
   */
  onDesktop?(tool: RealtimeDesktopTool, args: Record<string, unknown>): Promise<string>;
  /** Sahkarmi's own app commands (open a place, make a workspace...), run by the window. */
  onApp?(tool: RealtimeAppTool, args: Record<string, unknown>): Promise<string>;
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

export type RealtimeDesktopTool =
  | "look"
  | "show"
  | "click"
  | "type"
  | "press_keys"
  | "scroll"
  | "stop";

interface ToolSpec {
  name: string;
  description: string;
  properties: Record<string, { type: "string" | "integer"; description: string }>;
  required: string[];
}

/** Small, quick actions the live model does itself; longer work goes to do_task. */
const DESKTOP_TOOLS: (ToolSpec & { name: RealtimeDesktopTool })[] = [
  {
    name: "look",
    description:
      "Read what is on the screen now: the window in front and its text. Use it before acting and whenever you are unsure.",
    properties: {},
    required: [],
  },
  {
    name: "show",
    description:
      "Point the owner to a control by its exact name without touching it (an outline on screen). Use for 'show me' or 'where is'.",
    properties: { name: { type: "string", description: "The control's name as it appears." } },
    required: ["name"],
  },
  {
    name: "click",
    description: "Click a control in the front window by its exact name.",
    properties: { name: { type: "string", description: "The control's name as it appears." } },
    required: ["name"],
  },
  {
    name: "type",
    description: "Type text into whatever has the keyboard focus.",
    properties: { text: { type: "string", description: "The text to type." } },
    required: ["text"],
  },
  {
    name: "press_keys",
    description: 'Press keys or a shortcut, for example "enter", "ctrl+s", "alt+tab".',
    properties: { keys: { type: "string", description: "Keys separated by +." } },
    required: ["keys"],
  },
  {
    name: "scroll",
    description: "Scroll the window in front up or down.",
    properties: { direction: { type: "string", description: '"up" or "down".' } },
    required: ["direction"],
  },
  {
    name: "stop",
    description: "Stop the coworker's running task at once (the owner said stop or cancel).",
    properties: {},
    required: [],
  },
];

/**
 * Running Sahkarmi itself (Part C): commands, never clicks inside Sahkarmi's own window. Only
 * three tools, so the list stays small: find, run, describe.
 */
const APP_TOOLS: (ToolSpec & { name: RealtimeAppTool })[] = [
  {
    name: "find_commands",
    description:
      "Find Sahkarmi's own commands for what the owner wants in Sahkarmi (open a page or a settings section, go back, make or switch a workspace, turn a feature on or off, run a routine, give a coworker a job). Pass the meaning in a few English words. Returns ids, what each needs, and its risk.",
    properties: {
      query: { type: "string", description: "A few English words, e.g. 'settings phone'." },
    },
    required: ["query"],
  },
  {
    name: "run_command",
    description:
      'Run one Sahkarmi command by the id find_commands gave. Pass any words it needs as args_json, e.g. {"name":"Shop"}. If the request is unclear, ask the owner one short question instead of guessing.',
    properties: {
      id: { type: "string", description: "The command id from find_commands." },
      args_json: { type: "string", description: "JSON object with the words the command needs." },
    },
    required: ["id"],
  },
  {
    name: "describe_app_state",
    description: "Say where Sahkarmi is now and what its page shows (for 'what is this page?').",
    properties: {},
    required: [],
  },
];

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
              functionDeclarations: this.#tools().map((tool) => ({
                name: tool.name,
                description: tool.description,
                ...(Object.keys(tool.properties).length > 0
                  ? {
                      parameters: {
                        type: "OBJECT",
                        properties: Object.fromEntries(
                          Object.entries(tool.properties).map(([key, value]) => [
                            key,
                            { type: value.type.toUpperCase(), description: value.description },
                          ]),
                        ),
                        required: tool.required,
                      },
                    }
                  : {}),
              })),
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
        tools: this.#tools().map((tool) => ({
          type: "function",
          name: tool.name,
          description: tool.description,
          parameters: { type: "object", properties: tool.properties, required: tool.required },
        })),
      },
    });
  }

  /** The tools offered: do_task, plus the small direct actions when the app can run them. */
  #tools(): ToolSpec[] {
    const doTask: ToolSpec = {
      name: "do_task",
      description: DO_TASK_DESCRIPTION,
      properties: { task: { type: "string", description: "The task in one or two sentences." } },
      required: ["task"],
    };
    const events = this.#options.events;
    return [doTask, ...(events.onDesktop ? DESKTOP_TOOLS : []), ...(events.onApp ? APP_TOOLS : [])];
  }

  /** One tool call, whichever provider made it. */
  async #callTool(name: string | undefined, args: Record<string, unknown>): Promise<string> {
    const events = this.#options.events;
    try {
      if (name === "do_task") {
        const task = typeof args.task === "string" ? args.task.trim() : "";
        return task ? await events.onTask(task) : "Say what the task is.";
      }
      const desktop = DESKTOP_TOOLS.find((tool) => tool.name === name);
      if (desktop && events.onDesktop) return await events.onDesktop(desktop.name, args);
      const app = APP_TOOLS.find((tool) => tool.name === name);
      if (app && events.onApp) return await events.onApp(app.name, args);
      return "Unknown tool.";
    } catch (error) {
      return `Failed: ${error instanceof Error ? error.message : String(error)}`;
    }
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
      for (const call of calls as Array<{
        id?: string;
        name?: string;
        args?: Record<string, unknown>;
      }>) {
        const result = await this.#callTool(call.name, call.args ?? {});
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
        let args: Record<string, unknown> = {};
        try {
          const parsed = JSON.parse(String(message.arguments ?? "{}"));
          if (parsed && typeof parsed === "object") args = parsed as Record<string, unknown>;
        } catch {
          args = {};
        }
        const result = await this.#callTool(
          typeof message.name === "string" ? message.name : undefined,
          args,
        );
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
    "For a quick step on screen (look, show, click a named control, type, press keys, scroll) use those tools directly; each answer tells you what the screen reads afterwards. For longer work on the computer or in the browser, call do_task with a clear description. Never claim a task is done until you are told its result.",
    "For anything inside Sahkarmi itself (open a page or a setting, go back, workspaces, features, routines, giving a coworker a job), use find_commands then run_command; never click or type inside Sahkarmi. Say the one-line result. For 'what is this page' use describe_app_state.",
    "Sending, paying, posting and deleting always ask the owner first; if a step is refused, say so plainly.",
    "If the owner says yes, no, stop or cancel about an approval or a running task, Sahkarmi handles it; just acknowledge in a few words.",
  ].join("\n");
}
