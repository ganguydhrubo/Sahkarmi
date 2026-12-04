// A small WebSocket server side (RFC 6455) for the "My Chrome" extension link: text messages,
// ping/pong and close, nothing else. It lives here so the app needs no extra package.
import { createHash } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";

const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
/** Screenshots of a page are the biggest messages; anything larger is refused. */
export const MAX_MESSAGE_BYTES = 32 * 1024 * 1024;

/** The Sec-WebSocket-Accept answer for a client's key. */
export function acceptKey(key: string): string {
  return createHash("sha1").update(`${key}${GUID}`).digest("base64");
}

/** One frame to send, server to client (never masked). */
export function encodeFrame(opcode: number, payload: Buffer): Buffer {
  const length = payload.length;
  let header: Buffer;
  if (length < 126) {
    header = Buffer.from([0x80 | opcode, length]);
  } else if (length < 65_536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(length), 2);
  }
  return Buffer.concat([header, payload]);
}

export interface DecodedFrame {
  fin: boolean;
  opcode: number;
  payload: Buffer;
}

/**
 * Reads whole frames from the front of `buffer`. Returns the frames and what is left over for the
 * next chunk. Client frames must be masked; an unmasked or oversized frame throws.
 */
export function decodeFrames(buffer: Buffer): { frames: DecodedFrame[]; rest: Buffer } {
  const frames: DecodedFrame[] = [];
  let offset = 0;
  while (buffer.length - offset >= 2) {
    const first = buffer[offset];
    const second = buffer[offset + 1];
    const masked = (second & 0x80) !== 0;
    if (!masked) throw new Error("Unmasked frame from the client.");
    let length = second & 0x7f;
    let cursor = offset + 2;
    if (length === 126) {
      if (buffer.length - cursor < 2) break;
      length = buffer.readUInt16BE(cursor);
      cursor += 2;
    } else if (length === 127) {
      if (buffer.length - cursor < 8) break;
      const big = buffer.readBigUInt64BE(cursor);
      if (big > BigInt(MAX_MESSAGE_BYTES)) throw new Error("Message too large.");
      length = Number(big);
      cursor += 8;
    }
    if (length > MAX_MESSAGE_BYTES) throw new Error("Message too large.");
    if (buffer.length - cursor < 4 + length) break;
    const mask = buffer.subarray(cursor, cursor + 4);
    cursor += 4;
    const payload = Buffer.from(buffer.subarray(cursor, cursor + length));
    for (let index = 0; index < payload.length; index += 1) payload[index] ^= mask[index % 4];
    frames.push({ fin: (first & 0x80) !== 0, opcode: first & 0x0f, payload });
    offset = cursor + length;
  }
  return { frames, rest: buffer.subarray(offset) };
}

/** One accepted WebSocket connection. */
export class MiniSocket {
  readonly #socket: Duplex;
  #buffer: Buffer = Buffer.alloc(0);
  #parts: Buffer[] = [];
  #partsBytes = 0;
  #closed = false;
  readonly #messageListeners = new Set<(text: string) => void>();
  readonly #closeListeners = new Set<() => void>();

  constructor(socket: Duplex, head: Buffer = Buffer.alloc(0)) {
    this.#socket = socket;
    socket.on("data", (chunk: Buffer) => this.#read(chunk));
    socket.on("close", () => this.#finish());
    socket.on("error", () => this.#finish());
    // Bytes that arrived together with the handshake belong to the first message.
    if (head.length > 0) queueMicrotask(() => this.#read(head));
  }

  get closed(): boolean {
    return this.#closed;
  }

  onMessage(listener: (text: string) => void): void {
    this.#messageListeners.add(listener);
  }

  onClose(listener: () => void): void {
    this.#closeListeners.add(listener);
  }

  send(text: string): void {
    if (this.#closed) return;
    this.#socket.write(encodeFrame(0x1, Buffer.from(text, "utf8")));
  }

  close(): void {
    if (this.#closed) return;
    try {
      this.#socket.write(encodeFrame(0x8, Buffer.alloc(0)));
    } catch {
      // already gone
    }
    this.#socket.end();
    this.#finish();
  }

  #read(chunk: Buffer): void {
    this.#buffer = Buffer.concat([this.#buffer, chunk]);
    let decoded: { frames: DecodedFrame[]; rest: Buffer };
    try {
      decoded = decodeFrames(this.#buffer);
    } catch {
      this.close();
      return;
    }
    this.#buffer = decoded.rest;
    for (const frame of decoded.frames) {
      if (frame.opcode === 0x8) {
        this.close();
        return;
      }
      if (frame.opcode === 0x9) {
        this.#socket.write(encodeFrame(0xa, frame.payload));
        continue;
      }
      if (frame.opcode === 0xa) continue;
      if (frame.opcode !== 0x0 && frame.opcode !== 0x1) continue;
      this.#parts.push(frame.payload);
      this.#partsBytes += frame.payload.length;
      if (this.#partsBytes > MAX_MESSAGE_BYTES) {
        this.close();
        return;
      }
      if (!frame.fin) continue;
      const text = Buffer.concat(this.#parts).toString("utf8");
      this.#parts = [];
      this.#partsBytes = 0;
      for (const listener of this.#messageListeners) listener(text);
    }
  }

  #finish(): void {
    if (this.#closed) return;
    this.#closed = true;
    for (const listener of this.#closeListeners) listener();
    this.#closeListeners.clear();
    this.#messageListeners.clear();
  }
}

/**
 * Completes the WebSocket handshake for an HTTP upgrade request, or refuses it. Only browser
 * extension pages may connect: any web page the owner opens is refused by its origin.
 */
export function acceptUpgrade(
  request: IncomingMessage,
  socket: Duplex,
  head: Buffer = Buffer.alloc(0),
): MiniSocket | null {
  const key = request.headers["sec-websocket-key"];
  const origin = String(request.headers.origin ?? "");
  const upgrade = String(request.headers.upgrade ?? "").toLowerCase();
  if (typeof key !== "string" || upgrade !== "websocket" || !isExtensionOrigin(origin)) {
    socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    socket.destroy();
    return null;
  }
  socket.write(
    [
      "HTTP/1.1 101 Switching Protocols",
      "Upgrade: websocket",
      "Connection: Upgrade",
      `Sec-WebSocket-Accept: ${acceptKey(key)}`,
      "",
      "",
    ].join("\r\n"),
  );
  return new MiniSocket(socket, head);
}

/** chrome-extension:// (Chrome, Edge, Brave) only; never a web page. */
export function isExtensionOrigin(origin: string): boolean {
  return /^chrome-extension:\/\/[a-p]{32}$/.test(origin);
}
