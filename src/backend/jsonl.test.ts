// @vitest-environment node

import { describe, expect, it } from "vitest";
import { JsonLineDecoder } from "./jsonl";

/** Captured-style Codex stdout in the old wire format, CRLF endings and noise included. */
const OLD_STDOUT_FIXTURE = [
  "codex app-server v0.40 listening on stdio",
  '{"id":1,"result":{"userAgent":"codex/0.40","platform":"windows"}}',
  "",
  "   ",
  '{"method":"thread/started","params":{"thread":{"id":"th_9","turns":[]}}}',
  '{"method":"item/commandExecution/requestApproval","id":0,"params":{"command":"dir"}}',
  '{"id":"str-7","error":{"code":-32601,"message":"Method not found"}}',
  '{"id":3,"result":null}',
  "",
].join("\r\n");

describe("JsonLineDecoder", () => {
  it("decodes an old-format stdout capture into the same objects", () => {
    const skipped: string[] = [];
    const decoder = new JsonLineDecoder((line) => skipped.push(line));
    const messages = [...decoder.push(Buffer.from(OLD_STDOUT_FIXTURE, "utf8")), ...decoder.end()];
    expect(messages).toEqual([
      { id: 1, result: { userAgent: "codex/0.40", platform: "windows" } },
      { method: "thread/started", params: { thread: { id: "th_9", turns: [] } } },
      { method: "item/commandExecution/requestApproval", id: 0, params: { command: "dir" } },
      { id: "str-7", error: { code: -32601, message: "Method not found" } },
      { id: 3, result: null },
    ]);
    expect(skipped).toEqual(["codex app-server v0.40 listening on stdio"]);
  });

  it("waits for the newline before returning a message", () => {
    const decoder = new JsonLineDecoder();
    expect(decoder.push('{"method":"a",')).toEqual([]);
    expect(decoder.push('"params":{"n":1}')).toEqual([]);
    expect(decoder.push("}\n")).toEqual([{ method: "a", params: { n: 1 } }]);
  });

  it("returns several messages from one chunk, in order", () => {
    const decoder = new JsonLineDecoder();
    expect(decoder.push('{"method":"x"}\n{"id":5,"result":7}\n{"method":"y"}')).toEqual([
      { method: "x" },
      { id: 5, result: 7 },
    ]);
    expect(decoder.end()).toEqual([{ method: "y" }]);
  });

  it("joins a multi-byte character split across byte chunks", () => {
    const decoder = new JsonLineDecoder();
    const bytes = Buffer.from('{"method":"say","params":{"text":"नमस्ते 🙏"}}\n', "utf8");
    const out = [];
    for (let index = 0; index < bytes.length; index += 3) {
      out.push(...decoder.push(bytes.subarray(index, index + 3)));
    }
    expect(out).toEqual([{ method: "say", params: { text: "नमस्ते 🙏" } }]);
  });

  it("accepts string chunks as they are", () => {
    const decoder = new JsonLineDecoder();
    expect(decoder.push('{"id":"a","result":"ok"}\n')).toEqual([{ id: "a", result: "ok" }]);
  });

  it("parses a final line without a newline on end, with or without a last chunk", () => {
    const first = new JsonLineDecoder();
    first.push('{"id":1,');
    expect(first.end('"result":true}')).toEqual([{ id: 1, result: true }]);

    const second = new JsonLineDecoder();
    expect(second.end()).toEqual([]);
  });

  it("can be reused after end", () => {
    const decoder = new JsonLineDecoder();
    decoder.push('{"method":"one"}\n{"meth');
    expect(decoder.end('od":"two"}')).toEqual([{ method: "two" }]);
    expect(decoder.push('{"method":"three"}\n')).toEqual([{ method: "three" }]);
  });

  it("throws on non-JSON text in strict mode", () => {
    const decoder = new JsonLineDecoder();
    expect(() => decoder.push("hello world\n")).toThrow(/^Invalid JSONL from Codex App Server: /);
  });

  it("throws on JSON that is not JSON-RPC in strict mode", () => {
    for (const line of ["[1,2]", "null", '"text"', '{"id":1}', '{"result":1}', '{"method":5}']) {
      const decoder = new JsonLineDecoder();
      expect(() => decoder.push(`${line}\n`)).toThrow(
        "Invalid JSON-RPC message from Codex App Server.",
      );
    }
  });

  it("keeps lines after a strict-mode failure for the next call", () => {
    const decoder = new JsonLineDecoder();
    expect(() => decoder.push('oops\n{"method":"later"}\n')).toThrow();
    expect(decoder.push("")).toEqual([{ method: "later" }]);
  });

  it("strict mode also throws for a bad trailing line on end", () => {
    const decoder = new JsonLineDecoder();
    decoder.push("trailing");
    expect(() => decoder.end()).toThrow(/Invalid JSONL/);
  });

  it("reports unusable lines in lenient mode, trimmed and cut to 500 characters", () => {
    const skipped: string[] = [];
    const decoder = new JsonLineDecoder((line) => skipped.push(line));
    const long = "x".repeat(900);
    expect(decoder.push(`  WARN something  \n${long}\n{"id":2}\n{"id":2,"error":{}}\n`)).toEqual([
      { id: 2, error: {} },
    ]);
    expect(decoder.end(" tail ")).toEqual([]);
    expect(skipped).toEqual(["WARN something", "x".repeat(500), '{"id":2}', "tail"]);
  });

  it("does not report blank lines", () => {
    const skipped: string[] = [];
    const decoder = new JsonLineDecoder((line) => skipped.push(line));
    expect(decoder.push("\n\r\n  \n")).toEqual([]);
    expect(decoder.end("   ")).toEqual([]);
    expect(skipped).toEqual([]);
  });
});
