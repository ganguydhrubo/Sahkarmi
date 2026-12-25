/**
 * Some AIs refuse a tool whose JSON schema is nested more than 10 levels deep ("JSON schema
 * exceeds the maximum nesting depth of 10 levels", A13 point 20). Connected apps bring their own
 * schemas, so every tool is capped here before any AI sees it: below the limit a part becomes
 * an open schema ({}), which accepts any value. Nothing else changes.
 */
export const MAX_SCHEMA_DEPTH = 10;

/** How deep a JSON value is nested: a plain value is 0, {} or [] is 1. */
export function jsonDepth(value: unknown): number {
  if (Array.isArray(value)) return 1 + Math.max(0, ...value.map(jsonDepth));
  if (value && typeof value === "object") {
    return 1 + Math.max(0, ...Object.values(value).map(jsonDepth));
  }
  return 0;
}

/**
 * The value with what is nested deeper than `max` levels opened up: a part becomes {}, and a list
 * of parts ("anyOf") is left out whole. An empty list there makes an AI refuse every tool.
 */
export function capDepth(value: unknown, max = MAX_SCHEMA_DEPTH): unknown {
  if (!value || typeof value !== "object" || jsonDepth(value) <= max) return value;
  if (Array.isArray(value)) return value.map((item) => capDepth(item, max - 1));
  if (max <= 1) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, item]) =>
      max <= 2 && Array.isArray(item) && jsonDepth(item) > 1
        ? []
        : [[key, capDepth(item, max - 1)]],
    ),
  );
}

/** Caps the schema of every tool in a dynamic tool list (namespaces and single tools). */
export function capToolSchemas(tools: readonly unknown[]): unknown[] {
  const capTool = (tool: unknown): unknown => {
    if (!tool || typeof tool !== "object") return tool;
    const entry = tool as Record<string, unknown>;
    const next: Record<string, unknown> = { ...entry };
    for (const field of ["inputSchema", "parameters", "input_schema"]) {
      if (field in entry) next[field] = capDepth(entry[field]);
    }
    if (Array.isArray(entry.tools)) next.tools = entry.tools.map(capTool);
    return next;
  };
  return tools.map(capTool);
}
