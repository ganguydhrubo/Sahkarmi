import { afterEach, describe, expect, it, vi } from "vitest";
import { paneCovered, watchPaneCover } from "./pane-cover";

afterEach(() => document.body.replaceChildren());

describe("what lies over the live browser page", () => {
  const area = () => {
    const element = document.createElement("div");
    document.body.append(element);
    element.getBoundingClientRect = () => new DOMRect(600, 100, 400, 600);
    return element;
  };
  const over = (role?: string) => {
    const element = document.createElement("div");
    if (role) element.setAttribute("role", role);
    element.getBoundingClientRect = () => new DOMRect(500, 200, 300, 300);
    document.body.append(element);
    return element;
  };

  it("a layer nobody sees is no cover, so the page stays live (R6)", () => {
    const page = area();
    over();
    expect(paneCovered(page)).toBe(false);
    const menu = over("menu");
    expect(paneCovered(page)).toBe(true);
    menu.style.display = "none";
    expect(paneCovered(page)).toBe(false);
  });

  it("an answer that is being written costs no look (R7)", async () => {
    const look = vi.fn();
    const stop = watchPaneCover(look);
    const pause = () => new Promise((resolve) => setTimeout(resolve, 160));
    await pause();
    expect(look).toHaveBeenCalledTimes(1);
    const chat = document.createElement("div");
    document.body.append(chat);
    for (let step = 0; step < 50; step += 1) {
      const word = document.createElement("span");
      word.textContent = "word ";
      chat.append(word);
      chat.className = `writing-${step}`;
    }
    await pause();
    expect(look).toHaveBeenCalledTimes(1);
    const menu = over("menu");
    await pause();
    expect(look).toHaveBeenCalledTimes(2);
    menu.className = "open";
    await pause();
    expect(look).toHaveBeenCalledTimes(3);
    stop();
  });
});
