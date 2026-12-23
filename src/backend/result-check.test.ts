// @vitest-environment node
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { brokenFiles } from "./result-check";

describe("brokenFiles (A9 point 7)", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "sahkarmi-result-"));
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));
  const make = async (name: string, content: string | Buffer) => {
    await writeFile(join(dir, name), content);
    return join(dir, name);
  };

  it("finds an empty file and one that is not what its name says", async () => {
    const paths = [
      await make("empty.xlsx", ""),
      await make("text-only.docx", "This is just text"),
      await make("good.xlsx", Buffer.from([0x50, 0x4b, 3, 4, 0])),
      await make("with-password.xlsx", Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 1])),
      await make("late-mark.pdf", "\n\n%PDF-1.7 ..."),
      await make("notes.txt", ""),
      join(dir, "gone.pdf"),
    ];
    expect(await brokenFiles(paths)).toEqual(["empty.xlsx", "text-only.docx"]);
  });
});
