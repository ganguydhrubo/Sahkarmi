import { describe, expect, it, vi } from "vitest";

// Counts what the parser is asked to read, so a streamed reply can prove it re-reads only its tail.
const parses = vi.hoisted(() => ({ lengths: [] as number[] }));
vi.mock("../markdown", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../markdown")>();
  return {
    ...actual,
    parseMarkdown: (source: string) => {
      parses.lengths.push(source.length);
      return actual.parseMarkdown(source);
    },
  };
});

import { parseMarkdown } from "../markdown";
import { createIncrementalParser } from "./RichMarkdown";

function streamedReply(tokens: number): string[] {
  const pieces: string[] = [];
  for (let i = 0; i < tokens; i += 1) {
    if (i % 150 === 149) pieces.push(`\n\n\`\`\`js\nconst n = ${i};\n\`\`\`\n\n`);
    else if (i % 90 === 89) pieces.push(`\n\n## Part ${i}\n\n`);
    else if (i % 40 === 39) pieces.push(`word${i}.\n\n`);
    else if (i % 70 === 69) pieces.push(`\n\n- item ${i}\n- item ${i + 1}\n\n`);
    else pieces.push(`word${i} `);
  }
  return pieces;
}

describe("incremental markdown while streaming", () => {
  it("re-reads only the unfinished tail of a 5,000-token reply and matches a full parse", () => {
    const parse = createIncrementalParser();
    let body = "";
    let blocks = parse(body);
    parses.lengths.length = 0;
    const checkpoints = new Set([1_000, 2_500, 4_000]);
    let index = 0;
    for (const piece of streamedReply(5_000)) {
      body += piece;
      blocks = parse(body);
      if (checkpoints.has(index)) expect(blocks).toEqual(parseMarkdown(body));
      index += 1;
    }
    // Near the end of the stream the parser reads a small tail, never the whole body (the last
    // full parse of a checkpoint is a thousand tokens back).
    const late = parses.lengths.slice(-200);
    expect(Math.max(...late)).toBeLessThan(body.length / 10);
    expect(body.length).toBeGreaterThan(20_000);
    expect(blocks).toEqual(parseMarkdown(body));
  });

  it("keeps the identity of blocks that did not change", () => {
    const parse = createIncrementalParser();
    const first = parse("# Title\n\nFirst paragraph.\n\nSecond");
    const second = parse("# Title\n\nFirst paragraph.\n\nSecond paragraph grows");
    expect(second[0]).toBe(first[0]);
    expect(second[1]).toBe(first[1]);
    expect(second[2]).not.toBe(first[2]);
  });

  it("starts over when the body no longer continues the previous one", () => {
    const parse = createIncrementalParser();
    parse("One.\n\nTwo.\n\nThree");
    expect(parse("Edited.\n\nFour")).toEqual(parseMarkdown("Edited.\n\nFour"));
  });

  it("never splits a list, a quote or an open code block away from what follows", () => {
    const parse = createIncrementalParser();
    const steps = [
      "1. One\n\n",
      "1. One\n\n2. Two\n\n",
      "1. One\n\n2. Two\n\n> quote\n\n",
      "1. One\n\n2. Two\n\n> quote\n\n> more\n\n```\nopen\n\n",
      "1. One\n\n2. Two\n\n> quote\n\n> more\n\n```\nopen\n\nstill code\n```\n",
    ];
    for (const step of steps) expect(parse(step)).toEqual(parseMarkdown(step));
  });
});
