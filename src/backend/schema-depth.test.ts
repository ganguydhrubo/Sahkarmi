// @vitest-environment node
import { describe, expect, it } from "vitest";
import { SAHKARMI_DYNAMIC_TOOLS } from "./agent-service/team-tools";
import { BROWSER_DYNAMIC_TOOLS } from "./browser-host/tools";
import { capDepth, capToolSchemas, jsonDepth, MAX_SCHEMA_DEPTH } from "./schema-depth";

/** A schema nested `levels` objects deep, as some connected apps send. */
function deepSchema(levels: number): Record<string, unknown> {
  let schema: Record<string, unknown> = { type: "string" };
  for (let level = 0; level < levels; level += 1) {
    schema = { type: "object", properties: { inner: schema } };
  }
  return schema;
}

describe("tool schemas every AI accepts (A13 point 20)", () => {
  it("caps a connected app's deep schema at 10 levels, keeping the top as it was", () => {
    const tool = { name: "deep_tool", description: "x", inputSchema: deepSchema(12) };
    expect(jsonDepth(tool.inputSchema)).toBeGreaterThan(MAX_SCHEMA_DEPTH);
    const [capped] = capToolSchemas([{ type: "namespace", name: "composio", tools: [tool] }]) as [
      { tools: Array<{ inputSchema: unknown; name: string }> },
    ];
    expect(jsonDepth(capped.tools[0]?.inputSchema)).toBeLessThanOrEqual(MAX_SCHEMA_DEPTH);
    expect(capped.tools[0]?.name).toBe("deep_tool");
    expect((capped.tools[0]?.inputSchema as { type?: string } | undefined)?.type).toBe("object");
  });

  it("never leaves an empty choice where it cuts: the AIs refuse the whole tool for that", () => {
    const row = {
      type: "object",
      required: ["value"],
      properties: { value: { anyOf: [{ type: "string" }, { type: "array", items: {} }] } },
    };
    let schema: Record<string, unknown> = row;
    const found: string[] = [];
    const look = (value: unknown, path: string): void => {
      if (Array.isArray(value) && value.length === 0) found.push(path);
      if (value && typeof value === "object")
        for (const [key, item] of Object.entries(value)) look(item, `${path}/${key}`);
    };
    for (let level = 0; level < 12; level += 1) {
      const capped = capDepth(schema);
      expect(jsonDepth(capped)).toBeLessThanOrEqual(MAX_SCHEMA_DEPTH);
      look(capped, `level ${level}`);
      schema = level % 2 ? { type: "array", items: schema } : { anyOf: [schema, { type: "null" }] };
    }
    expect(found).toEqual([]);
  });

  it("keeps a plain part that still fits at the last level", () => {
    expect(capDepth({ a: { type: "string", enum: ["x"] } }, 3)).toEqual({
      a: { type: "string", enum: ["x"] },
    });
    expect(capDepth({ a: { type: "string", enum: ["x"] } }, 2)).toEqual({ a: {} });
  });

  it("leaves a schema that fits unchanged", () => {
    const fits = deepSchema(3);
    expect(capDepth(fits)).toEqual(fits);
  });

  it("Sahkarmi's own tools already fit every AI's limit", () => {
    const own = [SAHKARMI_DYNAMIC_TOOLS, ...BROWSER_DYNAMIC_TOOLS];
    for (const set of own) {
      const tools = "tools" in set ? (set.tools as unknown[]) : [set];
      for (const tool of tools) {
        const schema =
          (tool as { inputSchema?: unknown; parameters?: unknown }).inputSchema ??
          (tool as { parameters?: unknown }).parameters;
        expect(jsonDepth(schema)).toBeLessThanOrEqual(MAX_SCHEMA_DEPTH);
      }
    }
  });
});
