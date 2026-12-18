import { render } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { crewMember } from "../crew";
import { AgentAvatar } from "./AgentAvatar";

// The user asks for reduced motion before the component module loads.
vi.hoisted(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query.includes("prefers-reduced-motion") && query.includes("reduce"),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
});

describe("AgentAvatar with reduced motion", () => {
  it("shows only the still frame of a crew robot", () => {
    const member = crewMember("startup");
    if (!member) throw new Error("startup robot missing");
    const { container } = render(() => <AgentAvatar model="startup" live />);
    const el = container.firstElementChild as HTMLElement;
    expect(el).toHaveClass("bot-avatar", "crew-avatar");
    expect(el).toHaveAttribute("data-crew", "startup");
    const imgs = el.querySelectorAll("img");
    expect(imgs).toHaveLength(1);
    expect(imgs[0]).toHaveClass("crew-avatar-still");
    expect(imgs[0]).toHaveAttribute("src", member.still);
    expect(imgs[0]).toHaveAttribute("alt", "");
    expect(imgs[0].getAttribute("draggable")).toBe("false");
    expect(el.querySelector(".crew-avatar-idle")).toBeNull();
    expect(el.querySelector(".crew-avatar-wave")).toBeNull();
  });

  it("shows a still character, never a drawn shape, for a coworker without a robot", () => {
    const { container } = render(() => <AgentAvatar seed="no-robot" model={null} />);
    const el = container.firstElementChild as HTMLElement;
    expect(el).toHaveClass("crew-avatar");
    expect(el.querySelector("svg.agent-mark")).toBeNull();
    expect(el.querySelectorAll("img")).toHaveLength(1);
  });
});
