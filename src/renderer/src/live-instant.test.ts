import { describe, expect, it } from "vitest";
import { instantCommand } from "./live-instant";

describe("Hands-on Live instant commands", () => {
  it("knows scroll, tabs and back in many languages", () => {
    expect(instantCommand("Scroll down.")).toEqual({ kind: "scroll", direction: "down" });
    expect(instantCommand("नीचे स्क्रॉल करो")).toEqual({ kind: "scroll", direction: "down" });
    expect(instantCommand("উপরে স্ক্রল করো")).toEqual({ kind: "scroll", direction: "up" });
    expect(instantCommand("向上滚动")).toEqual({ kind: "scroll", direction: "up" });
    expect(instantCommand("Next tab")).toEqual({ kind: "tab", direction: "next" });
    expect(instantCommand("onglet précédent")).toEqual({ kind: "tab", direction: "previous" });
    expect(instantCommand("Go back!")).toEqual({ kind: "back" });
    expect(instantCommand("назад")).toEqual({ kind: "back" });
  });

  it("reads open, show and click with a short name, before or after the verb", () => {
    expect(instantCommand("Open Notepad")).toEqual({ kind: "open", target: "notepad" });
    expect(instantCommand("notepad खोलो")).toEqual({ kind: "open", target: "notepad" });
    expect(instantCommand("打开记事本")).toEqual({ kind: "open", target: "记事本" });
    expect(instantCommand("Show me the File menu")).toEqual({
      kind: "show",
      name: "the file menu",
    });
    expect(instantCommand("File মেনু দেখাও")).toEqual({ kind: "show", name: "file মেনু" });
    expect(instantCommand("Click on Save")).toEqual({ kind: "click", name: "save" });
    expect(instantCommand("haz clic en Guardar")).toEqual({ kind: "click", name: "guardar" });
    expect(instantCommand("Save पर क्लिक करो")).toEqual({ kind: "click", name: "save" });
  });

  it("knows volume and going to another window, in many languages", () => {
    expect(instantCommand("Volume up")).toEqual({ kind: "volume", direction: "up" });
    expect(instantCommand("আওয়াজ কমাও")).toEqual({ kind: "volume", direction: "down" });
    expect(instantCommand("음소거")).toEqual({ kind: "volume", direction: "mute" });
    expect(instantCommand("next window")).toEqual({ kind: "window", name: null });
    expect(instantCommand("Switch to Excel")).toEqual({ kind: "window", name: "excel" });
    expect(instantCommand("Excel पर जाओ")).toEqual({ kind: "window", name: "excel" });
  });

  it("leaves real instructions and long names to the coworker", () => {
    expect(instantCommand("Open Notepad and write a poem about the sea")).toBeNull();
    expect(instantCommand("Click the blue button at the bottom left of the window")).toBeNull();
    expect(instantCommand("What do you see on my screen?")).toBeNull();
    expect(instantCommand("opening")).toBeNull();
    expect(instantCommand("click")).toBeNull();
    expect(instantCommand("")).toBeNull();
  });
});
