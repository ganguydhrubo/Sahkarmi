// @vitest-environment node
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { connect, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { acceptKey, decodeFrames, encodeFrame, isExtensionOrigin } from "./mini-websocket";
import { codesMatch, MyChromeBridge, newLinkCode } from "./my-chrome-bridge";

const EXTENSION_ORIGIN = `chrome-extension://${"a".repeat(32)}`;

/** A client frame (masked), as a browser sends it. */
function clientFrame(text: string): Buffer {
  const payload = Buffer.from(text, "utf8");
  const mask = randomBytes(4);
  const masked = Buffer.from(payload);
  for (let index = 0; index < masked.length; index += 1) masked[index] ^= mask[index % 4];
  const length = payload.length;
  let header: Buffer;
  if (length < 126) header = Buffer.from([0x81, 0x80 | length]);
  else if (length < 65_536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(length), 2);
  }
  return Buffer.concat([header, mask, masked]);
}

/** Reads unmasked server frames. */
function serverTexts(buffer: Buffer): { texts: string[]; rest: Buffer } {
  const texts: string[] = [];
  let offset = 0;
  while (buffer.length - offset >= 2) {
    let length = buffer[offset + 1] & 0x7f;
    let cursor = offset + 2;
    if (length === 126) {
      if (buffer.length - cursor < 2) break;
      length = buffer.readUInt16BE(cursor);
      cursor += 2;
    } else if (length === 127) {
      if (buffer.length - cursor < 8) break;
      length = Number(buffer.readBigUInt64BE(cursor));
      cursor += 8;
    }
    if (buffer.length - cursor < length) break;
    if ((buffer[offset] & 0x0f) === 0x1) {
      texts.push(buffer.subarray(cursor, cursor + length).toString("utf8"));
    }
    offset = cursor + length;
  }
  return { texts, rest: buffer.subarray(offset) };
}

interface FakeExtension {
  socket: Socket;
  messages: Array<Record<string, unknown>>;
  send: (message: unknown) => void;
  next: (
    predicate: (message: Record<string, unknown>) => boolean,
  ) => Promise<Record<string, unknown>>;
}

async function openExtension(port: number, origin = EXTENSION_ORIGIN): Promise<FakeExtension> {
  const socket = connect(port, "127.0.0.1");
  await new Promise<void>((resolve, reject) => {
    socket.once("connect", () => resolve());
    socket.once("error", reject);
  });
  const key = randomBytes(16).toString("base64");
  socket.write(
    [
      "GET / HTTP/1.1",
      `Host: 127.0.0.1:${port}`,
      "Upgrade: websocket",
      "Connection: Upgrade",
      `Sec-WebSocket-Key: ${key}`,
      "Sec-WebSocket-Version: 13",
      `Origin: ${origin}`,
      "",
      "",
    ].join("\r\n"),
  );
  const messages: Array<Record<string, unknown>> = [];
  let buffer: Buffer = Buffer.alloc(0);
  let handshake = "";
  let upgraded = false;
  const waiters = new Set<() => void>();
  socket.on("data", (chunk: Buffer) => {
    if (!upgraded) {
      handshake += chunk.toString("latin1");
      const end = handshake.indexOf("\r\n\r\n");
      if (end < 0) return;
      upgraded = true;
      expect(handshake).toContain(`Sec-WebSocket-Accept: ${acceptKey(key)}`);
      buffer = Buffer.from(handshake.slice(end + 4), "latin1");
    } else {
      buffer = Buffer.concat([buffer, chunk]);
    }
    const read = serverTexts(buffer);
    buffer = read.rest;
    for (const text of read.texts) messages.push(JSON.parse(text));
    for (const waiter of [...waiters]) waiter();
  });
  return {
    socket,
    messages,
    send: (message) => socket.write(clientFrame(JSON.stringify(message))),
    next: (predicate) =>
      new Promise((resolve, reject) => {
        const check = () => {
          const found = messages.find(predicate);
          if (!found) return;
          waiters.delete(check);
          clearTimeout(timer);
          resolve(found);
        };
        const timer = setTimeout(() => {
          waiters.delete(check);
          reject(new Error("no such message"));
        }, 5_000);
        waiters.add(check);
        check();
      }),
  };
}

let root: string;
let bridge: MyChromeBridge | null = null;
const ports = [48615 + Math.floor(Math.random() * 400)];

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "sahkarmi-my-chrome-"));
});

afterEach(async () => {
  await bridge?.stop();
  bridge = null;
  await rm(root, { recursive: true, force: true });
});

describe("mini WebSocket", () => {
  it("answers the handshake key the way RFC 6455 shows it", () => {
    expect(acceptKey("dGhlIHNhbXBsZSBub25jZQ==")).toBe("s3pPLMBiTxaQ9kYGzzhZRbK+xOo=");
  });

  it("reads masked frames of every length, and keeps a partial frame for later", () => {
    const long = "x".repeat(70_000);
    const both = Buffer.concat([clientFrame("hi"), clientFrame(long)]);
    const first = decodeFrames(both.subarray(0, both.length - 10));
    expect(first.frames.map((frame) => frame.payload.toString())).toEqual(["hi"]);
    const rest = decodeFrames(Buffer.concat([first.rest, both.subarray(both.length - 10)]));
    expect(rest.frames[0]?.payload.toString()).toBe(long);
    expect(rest.rest.length).toBe(0);
  });

  it("refuses unmasked client frames", () => {
    expect(() => decodeFrames(encodeFrame(0x1, Buffer.from("no mask")))).toThrow();
  });

  it("lets only extension pages connect, never a web page", () => {
    expect(isExtensionOrigin(EXTENSION_ORIGIN)).toBe(true);
    expect(isExtensionOrigin("https://evil.example")).toBe(false);
    expect(isExtensionOrigin("chrome-extension://short")).toBe(false);
    expect(isExtensionOrigin("")).toBe(false);
  });
});

describe("My Chrome bridge", () => {
  it("is off by default and listens on nothing", async () => {
    bridge = new MyChromeBridge(root, { ports, extensionFolder: "ext" });
    await bridge.initialize();
    await bridge.start();
    expect(bridge.status()).toMatchObject({ enabled: false, connected: false, port: null });
    expect(bridge.activeThisRun).toBe(false);
    await expect(bridge.connect(50)).rejects.toThrow(/My Chrome is off/);
  });

  it("makes 8-character codes and compares them safely", () => {
    const code = newLinkCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(codesMatch(code.toLowerCase(), code)).toBe(true);
    expect(codesMatch("WRONG123", code)).toBe(code === "WRONG123");
    expect(codesMatch(undefined, code)).toBe(false);
  });

  it("asks for a restart when switched on, and remembers the switch", async () => {
    bridge = new MyChromeBridge(root, { ports, extensionFolder: "ext" });
    await bridge.initialize();
    const status = await bridge.setEnabled(true);
    expect(status).toMatchObject({ enabled: true, restartNeeded: true });
    expect(status.port).toBe(ports[0]);
    const saved = JSON.parse(await readFile(join(root, "my-chrome.json"), "utf8"));
    expect(saved).toMatchObject({ v: 1, enabled: true, code: status.code });
  });

  it("refuses a wrong code and a web page, links the right code, and relays commands", async () => {
    bridge = new MyChromeBridge(root, { ports, extensionFolder: "ext" });
    await bridge.initialize();
    const { code } = await bridge.setEnabled(true);

    const wrong = await openExtension(ports[0]);
    wrong.send({ type: "hello", code: "AAAAAAAA", version: "1.0.0" });
    await expect(wrong.next((message) => message.type === "refused")).resolves.toBeTruthy();
    expect(bridge.status().connected).toBe(false);

    const page = connect(ports[0], "127.0.0.1");
    const pageAnswer = await new Promise<string>((resolve) => {
      page.on("data", (chunk) => resolve(chunk.toString()));
      page.write(
        "GET / HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: a2V5a2V5a2V5a2V5a2V5aw==\r\nSec-WebSocket-Version: 13\r\nOrigin: https://evil.example\r\n\r\n",
      );
    });
    expect(pageAnswer).toMatch(/^HTTP\/1\.1 403/);
    page.destroy();

    const extension = await openExtension(ports[0]);
    extension.send({ type: "hello", code, version: "1.0.0" });
    await extension.next((message) => message.type === "welcome");
    expect(bridge.status()).toMatchObject({ connected: true, extensionVersion: "1.0.0" });

    const connection = await bridge.connect(1_000);
    const events: string[] = [];
    connection.on((method, _params, sessionId) => events.push(`${method}@${sessionId}`));
    const answer = connection.send<{ targetId: string }>("Target.createTarget", {
      url: "https://example.com/",
    });
    const command = await extension.next((message) => message.type === "cdp");
    expect(command).toMatchObject({ method: "Target.createTarget" });
    extension.send({ type: "result", id: command.id, result: { targetId: "tab-7" } });
    await expect(answer).resolves.toEqual({ targetId: "tab-7" });

    const failing = connection.send("Page.reload", {}, "session-7");
    const second = await extension.next(
      (message) => message.type === "cdp" && message.method === "Page.reload",
    );
    expect(second.sessionId).toBe("session-7");
    extension.send({ type: "result", id: second.id, error: "Tab was closed." });
    await expect(failing).rejects.toThrow("Tab was closed.");

    extension.send({
      type: "event",
      method: "Page.frameStartedLoading",
      params: {},
      sessionId: "session-7",
    });
    await expect.poll(() => events).toContain("Page.frameStartedLoading@session-7");

    // Letting go detaches the tabs in Chrome; the link itself stays for the next use.
    connection.kill();
    await extension.next((message) => message.type === "detachAll");
    expect(connection.isClosed).toBe(true);
    expect(bridge.status().connected).toBe(true);

    // The extension going away ends the connection with a clear error.
    const again = await bridge.connect(1_000);
    const pending = again.send("Target.getTargets");
    extension.socket.destroy();
    await expect(pending).rejects.toThrow(/disconnected/);
    await expect.poll(() => bridge?.status().connected).toBe(false);
  });

  it("a new code unlinks the extension until it is entered again", async () => {
    bridge = new MyChromeBridge(root, { ports, extensionFolder: "ext" });
    await bridge.initialize();
    const { code } = await bridge.setEnabled(true);
    const extension = await openExtension(ports[0]);
    extension.send({ type: "hello", code, version: "1.0.0" });
    await extension.next((message) => message.type === "welcome");
    const renewed = await bridge.newCode();
    expect(renewed.code).not.toBe(code);
    expect(renewed.connected).toBe(false);
    await expect(bridge.connect(100)).rejects.toThrow(/not linked yet/);
  });
});
