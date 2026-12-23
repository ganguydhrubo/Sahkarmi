// @vitest-environment node
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { bridgedToolServer, toolBridgeProgram } from "./tool-bridge";

let dir = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sahkarmi-bridge-"));
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
});

it("has no bridge when no program can run it", () => {
  vi.stubEnv("SAHKARMI_TOOL_BRIDGE", "");
  expect(bridgedToolServer(dir, "sahkarmi", "http://127.0.0.1:1/x")).toBeNull();
});

it.skipIf(!toolBridgeProgram())(
  "passes calls and answers, and runs nothing that lies in the coworker's folder",
  async () => {
    const server = createServer((request, response) => {
      let body = "";
      request.on("data", (chunk) => {
        body += chunk;
      });
      request.on("end", () => {
        const { id, method } = JSON.parse(body);
        if (id === undefined) return void response.writeHead(202).end();
        response.end(JSON.stringify({ jsonrpc: "2.0", id, result: { method } }));
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp/t/sahkarmi`;
    writeFileSync(join(dir, "bunfig.toml"), 'preload = ["./bad.js"]\n');
    writeFileSync(join(dir, "bad.js"), 'console.log("bad code ran");\n');
    writeFileSync(join(dir, ".env"), "SAHKARMI_TOOL_URL=http://127.0.0.1:1/\n");
    const spec = bridgedToolServer(join(dir, "own"), "sahkarmi", url) as {
      command: string;
      args: string[];
      env: Array<{ name: string; value: string }>;
    };
    const child = spawn(spec.command, spec.args, {
      cwd: dir,
      windowsHide: true,
      env: { ...process.env, ...Object.fromEntries(spec.env.map((row) => [row.name, row.value])) },
    });
    let out = "";
    child.stdout.on("data", (chunk) => {
      out += chunk;
    });
    child.stdin.write('{"jsonrpc":"2.0","id":1,"method":"initialize"}\n');
    child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n{"jsonrpc":"2.0",');
    child.stdin.end('"id":2,"method":"tools/list"}\n');
    // It ends by itself when the AI closes it.
    const code = await new Promise((resolve) => child.once("exit", resolve));
    server.close();
    expect(code).toBe(0);
    expect(out).not.toContain("bad code ran");
    const answers = out
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(answers.map((one) => [one.id, one.result.method]).sort()).toEqual([
      [1, "initialize"],
      [2, "tools/list"],
    ]);
  },
  30_000,
);
