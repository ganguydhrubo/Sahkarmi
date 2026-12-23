import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Pack, PackSource } from "../../../shared/pack";
import PackSheet from "./PackSheet";
import { PACK_LANGUAGES, PACK_WORD_COUNT, rawPackWords } from "./pack-words";

const bridge = window as unknown as { sahkarmi?: unknown };
const before = bridge.sahkarmi;
const pack = (): Pack => ({
  format: "sahkarmi.pack",
  version: 1,
  madeBy: "Sample Maker",
  coworkers: [
    {
      name: "Lena",
      role: "Order desk",
      instructions: "Answer orders kindly.",
      avatarShape: "circle" as never,
      avatarColor: "blue" as never,
      avatarModel: null,
      ways: [
        { title: "List orders", steps: ["Sum"] },
        { title: "Late orders", steps: ["Write"] },
      ],
    },
  ],
  routines: [{ name: "Monday orders", steps: [{ by: "Lena", do: "Read them" }], cadence: null }],
  rules: [
    {
      name: "Look first",
      coworker: "Lena",
      when: { kind: "ai-switched" },
      act: { kind: "notify" },
    },
  ],
  skills: [{ name: "Tone", text: "Be brief" }],
  apps: ["Gmail"],
});
let save: ReturnType<typeof vi.fn>;
let add: ReturnType<typeof vi.fn>;
const added = { botIds: ["b"], routines: 1, rules: 1, skills: 1 };

beforeEach(() => {
  save = vi.fn(async () => "C:\\x\\Lena.sahkarmi");
  add = vi.fn(async () => added);
  bridge.sahkarmi = { packs: { draft: async () => ({ ...pack(), madeBy: null }), save, add } };
});
afterEach(() => {
  cleanup();
  bridge.sahkarmi = before;
});

function show(props: { source?: PackSource; pack?: Pack }) {
  const onAdded = vi.fn();
  const onClose = vi.fn();
  render(() => (
    <PackSheet
      {...props}
      workspace={{ id: "w1", name: "My shop" }}
      onAdded={onAdded}
      onClose={onClose}
    />
  ));
  return { onAdded, onClose };
}

describe("the share and add sheet", () => {
  it("has every word in all 17 languages, with the name where it belongs", () => {
    expect(PACK_LANGUAGES).toHaveLength(17);
    for (const code of PACK_LANGUAGES) {
      const words = rawPackWords(code);
      expect(words.length, code).toBe(PACK_WORD_COUNT);
      expect(
        words.map((word, i) => (word.includes("{name}") ? i : -1)).filter((i) => i >= 0),
        code,
      ).toEqual([0, 13, 16]);
    }
  });

  it("shares only what is ticked; what was learned goes only when the person says so", async () => {
    show({ source: { kind: "coworker", botId: "b" } });
    await screen.findByText("Answer orders kindly.");
    expect(screen.getByLabelText("List orders")).not.toBeChecked();
    expect(screen.getByLabelText("Tone")).not.toBeChecked();
    await fireEvent.click(screen.getByLabelText("Late orders"));
    await fireEvent.click(screen.getByLabelText("Look first"));
    await fireEvent.input(screen.getByLabelText("Your name (optional)"), {
      target: { value: "Me" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Save the file" }));
    await screen.findByText("Saved. Send the file any way you like.");
    const sent = save.mock.calls[0][0] as Pack;
    expect(sent.madeBy).toBe("Me");
    expect(sent.coworkers[0].ways.map((way) => way.title)).toEqual(["Late orders"]);
    expect(sent.routines).toHaveLength(1);
    expect(sent.rules).toHaveLength(0);
    expect(sent.skills).toHaveLength(0);
  });

  it("shows a file, says the maker was not checked, and adds it only on the click", async () => {
    const { onAdded, onClose } = show({ pack: pack() });
    expect(
      screen.getByText("Made by Sample Maker. Sahkarmi has not checked who that is."),
    ).toBeTruthy();
    expect(add).not.toHaveBeenCalled();
    await fireEvent.click(screen.getByLabelText("Tone"));
    await fireEvent.click(screen.getByRole("button", { name: "Add to My shop" }));
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(added));
    expect(add.mock.calls[0][0].skills).toEqual([]);
    expect(add.mock.calls[0][1]).toBe("w1");
    expect(onClose).toHaveBeenCalled();
  });

  it("keeps the sheet open and says why when a file cannot be added", async () => {
    add.mockRejectedValue(new Error("That file is damaged. Ask for it again."));
    const { onClose } = show({ pack: pack() });
    await fireEvent.click(screen.getByRole("button", { name: "Add to My shop" }));
    expect((await screen.findByRole("alert")).textContent).toContain("damaged");
    expect(onClose).not.toHaveBeenCalled();
  });
});
